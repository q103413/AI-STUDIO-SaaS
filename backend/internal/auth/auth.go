// Package auth 提供密码哈希与无状态登录令牌（HMAC-SHA256，标准库实现，无额外依赖）。
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

var (
	ErrTokenInvalid = errors.New("登录状态无效，请重新登录")
	ErrTokenExpired = errors.New("登录已过期，请重新登录")
)

type claims struct {
	Sub string `json:"sub"`
	Iat int64  `json:"iat"`
	Exp int64  `json:"exp"`
}

// HashPassword 使用 bcrypt（cost 10）保存密码，绝不明文存库。
func HashPassword(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), 10)
	return string(b), err
}

func CheckPassword(hash, plain string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}

func sign(secret, payload string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// Sign 生成 token：base64url(claims).base64url(hmac)
func Sign(secret, uid string, ttl time.Duration) string {
	c := claims{Sub: uid, Iat: time.Now().Unix(), Exp: time.Now().Add(ttl).Unix()}
	b, _ := json.Marshal(c)
	payload := base64.RawURLEncoding.EncodeToString(b)
	return payload + "." + sign(secret, payload)
}

// Parse 校验签名与过期时间，返回用户 ID。
func Parse(secret, token string) (string, error) {
	parts := strings.Split(strings.TrimSpace(token), ".")
	if len(parts) != 2 {
		return "", ErrTokenInvalid
	}
	payload, sig := parts[0], parts[1]
	if !hmac.Equal([]byte(sig), []byte(sign(secret, payload))) {
		return "", ErrTokenInvalid
	}
	raw, err := base64.RawURLEncoding.DecodeString(payload)
	if err != nil {
		return "", ErrTokenInvalid
	}
	var c claims
	if err := json.Unmarshal(raw, &c); err != nil || c.Sub == "" {
		return "", ErrTokenInvalid
	}
	if c.Exp > 0 && time.Now().Unix() > c.Exp {
		return "", ErrTokenExpired
	}
	return c.Sub, nil
}
