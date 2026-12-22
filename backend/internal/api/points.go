package api

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"net/http"

	"aistudio/backend/internal/agent"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"

	"github.com/gin-gonic/gin"
)

// 1 积分 = 0.01 元；零成本模型（本地模拟）给一个固定演示价，方便跑通积分链路。
const pointsPerYuan = 100

// defaultPackages 是充值套餐默认值；后台可在 ai_settings 里改（键 recharge_packages）。
func defaultPackages() []models.PointPackage {
	return []models.PointPackage{
		{ID: "starter", Name: "体验包", Points: 1000, Price: 9.9, Tag: "先试试水", Desc: "约 50 张模拟图 / 4 条视频"},
		{ID: "creator", Name: "创作包", Points: 5000, Price: 45.0, Tag: "最受欢迎", Desc: "约 250 张图 / 20 条视频"},
		{ID: "studio", Name: "工作室", Points: 20000, Price: 168.0, Tag: "批量生产", Desc: "约 1000 张图 / 80 条视频"},
	}
}

// modelPointsCost 计算一次任务要扣多少积分：按单价换算，零价模型按任务类型给演示价。
func modelPointsCost(m models.Model, taskType string, params map[string]any) int64 {
	units := int64(1)
	if taskType == "image" {
		if n, ok := toFloat(params["n"]); ok && n >= 1 {
			units = int64(math.Round(n))
		}
	}
	per := int64(math.Round(m.CostPerUnit * pointsPerYuan))
	if per <= 0 {
		switch m.Provider {
		case "mock":
			switch taskType {
			case "video":
				per = 15
			case "doc":
				per = 3
			default:
				per = 5
			}
		case "comfyui":
			per = 0
		default:
			per = 1 // 未知零价模型保底 1 分，避免出现 0 元无限刷
		}
	}
	cost := per * units
	if cost < 1 {
		return 0
	}
	return cost
}

func toFloat(v any) (float64, bool) {
	switch x := v.(type) {
	case float64:
		return x, true
	case float32:
		return float64(x), true
	case int:
		return float64(x), true
	case int64:
		return float64(x), true
	case json.Number:
		f, err := x.Float64()
		return f, err == nil
	}
	return 0, false
}

// modelPointsCostWithDefaults 供模型列表展示「预估积分」，用 capabilities 默认参数推算。
func modelPointsCostWithDefaults(m models.Model) int64 {
	caps := agent.ParseCapabilities(m.CapabilitiesJSON)
	params := map[string]any{}
	for _, spec := range caps.Params {
		if spec.Default != nil {
			params[spec.Key] = spec.Default
		}
	}
	return modelPointsCost(m, m.TaskType, params)
}

// chargeForJob 预扣积分；余额不足返回 store.ErrInsufficientPoints。
func chargeForJob(ctx context.Context, d Deps, uid, jobID string, cost int64, reason string) (int64, error) {
	if cost <= 0 {
		u, err := d.Store.GetUserByID(ctx, uid)
		if err != nil {
			return 0, err
		}
		return u.Points, nil
	}
	return d.Store.AdjustPoints(ctx, uid, -cost, models.PointsKindConsume, reason, jobID)
}

// GET /api/points/summary
func pointsSummaryHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		u, err := d.Store.GetUserByID(c.Request.Context(), currentUserID(c))
		if err != nil {
			fail(c, http.StatusUnauthorized, "账号不存在")
			return
		}
		c.JSON(http.StatusOK, gin.H{"balance": u.Points, "user": u})
	}
}

// GET /api/points/logs
func pointsLogsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		list, err := d.Store.ListPointLogs(c.Request.Context(), currentUserID(c), 60)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"logs": list})
	}
}

// GET /api/points/packages
func pointsPackagesHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		s := loadSettings(c.Request.Context(), d)
		c.JSON(http.StatusOK, gin.H{"packages": s.Packages})
	}
}

// POST /api/points/recharge  {package_id}
func rechargeHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 生产环境未接入真实支付，禁止模拟充值产生真实积分。
		if d.Cfg.Production() {
			fail(c, http.StatusForbidden, "生产环境未接入支付，充值功能暂不可用")
			return
		}
		var req struct {
			PackageID string `json:"package_id"`
		}
		_ = c.ShouldBindJSON(&req)
		s := loadSettings(c.Request.Context(), d)
		var picked *models.PointPackage
		for i := range s.Packages {
			if s.Packages[i].ID == req.PackageID {
				picked = &s.Packages[i]
				break
			}
		}
		if picked == nil {
			fail(c, http.StatusBadRequest, "请选择有效的充值套餐")
			return
		}
		balance, err := d.Store.AdjustPoints(c.Request.Context(), currentUserID(c), picked.Points,
			models.PointsKindRecharge, "充值 "+picked.Name, "")
		if err != nil {
			if errors.Is(err, store.ErrInsufficientPoints) {
				fail(c, http.StatusPaymentRequired, err.Error())
				return
			}
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true, "balance": balance, "added": picked.Points, "package": picked})
	}
}
