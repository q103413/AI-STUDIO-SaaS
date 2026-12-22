-- ============================================================================
-- AI Studio Workbench · 数据库快照（结构 + 数据）
-- 导出：mysqldump 8.0.28 / 2026-12-22 / utf8mb4
-- 内容：7 张表，59 行 —— 用户 3、项目 4、任务 12、资产 10、积分流水 13、模型 11、系统配置 6
-- 用途：换机器 / 重装环境时一键还原「账号 + 积分 + 流水 + 任务 + 资产 + 后台配置」
--
-- 导入（项目根目录执行，库已存在即可，脚本内含 DROP TABLE IF EXISTS，会覆盖同名表）：
--   C:\dev\mysql\bin\mysql.exe --user=aistudio --password=aistudio_pass ^
--     --port=3307 --host=127.0.0.1 aistudio < deploy\seed-data.sql
--
-- 库不存在时先建库（需要 root）：
--   CREATE DATABASE aistudio DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   GRANT ALL PRIVILEGES ON aistudio.* TO 'aistudio'@'%';
--
-- 账号（密码都是 demo123456）：
--   demo       admin  2285 积分  承接历史项目 / 任务
--   visual     user    295 积分  第 2 轮界面临时验收号
--   tester281  user    300 积分  第 3 轮后台测试号
--
-- 注意：
--   1. 真实大模型 Key 不在库里，仍在 .env；不含 Key 时用「本地模拟」系列模型即可跑通全链路。
--   2. 本文件是「当时的数据快照」，日常开发不需要每次导入；AUTO_MIGRATE=true 时后端会
--      按 backend/internal/db/schema.sql 自己建表，seed 会补齐 11 个模型和 demo 账号。
--   3. 资产文件本身不在库里（backend/storage 未入库），只保留元数据；图片视频需另存。
-- ============================================================================

-- MySQL dump 10.13  Distrib 8.0.28, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: aistudio
-- ------------------------------------------------------
-- Server version	8.0.28

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `ai_assets`
--

DROP TABLE IF EXISTS `ai_assets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_assets` (
  `id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `project_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `job_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `asset_type` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'image' COMMENT 'image | video | audio | ref',
  `tag` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'output' COMMENT 'output | character | scene | style | ref',
  `url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `thumb_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_project` (`project_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_assets`
--

/*!40000 ALTER TABLE `ai_assets` DISABLE KEYS */;
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('078c013a-e897-4dc3-a143-2983badf8f35','236cde74-907c-4912-8383-9162ecc49134','8c3a2a3c-a38b-48ae-af33-7eb086058e42','video','output','http://127.0.0.1:8080/media/out/2026-12/1797847788569-213ff6ef887c38d5.mp4','http://127.0.0.1:8080/media/out/2026-12/1797847788569-262f2f9edae02bf2.jpg','2026-12-21 18:09:55');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('1913a633-ceb7-4b6d-8d7f-f5590d9880eb','236cde74-907c-4912-8383-9162ecc49134','e5282e7b-3a5c-4ac8-95b7-9f89ec55371e','image','output','http://127.0.0.1:8080/media/out/2026-12/1797848266952-df012e61a89b166f.png',NULL,'2026-12-21 18:17:50');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('2f4d593e-afe5-4aeb-b20d-b544ab3f573f','bab580e7-9216-4cab-9258-5b154a0a0f4f','1c769aea-640d-44c0-bb8a-6dd318f787cf','image','output','http://127.0.0.1:8080/media/out/2026-12/1797846047634-3615ddd7839cc7bb.png',NULL,'2026-12-21 17:40:51');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('59d9949c-996e-4b04-b39d-e45f606aeadf','bab580e7-9216-4cab-9258-5b154a0a0f4f','6de15773-b044-4bdf-a748-f9fb8bba52dd','doc','output','http://127.0.0.1:8080/media/out/2026-12/1797847316251-c7d8deb753e60dc5.md',NULL,'2026-12-21 18:02:00');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('68d92402-80fe-4998-90c9-2637636c953b','236cde74-907c-4912-8383-9162ecc49134','422fcd53-0a41-46d7-a624-a4799032c922','video','output','http://127.0.0.1:8080/media/out/2026-12/1797846060301-026d0374e419e280.mp4','http://127.0.0.1:8080/media/out/2026-12/1797846060301-33fb4c49aef3de6e.jpg','2026-12-21 17:41:07');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('953d0971-0a1e-49c6-8f4a-219d933ddb8c','8662123d-3267-4791-91bf-ac7508c43948','5b4a8f7f-d498-4373-a9f4-2c74e9cea413','image','output','http://127.0.0.1:8080/media/out/2026-12/1797848618985-18f4164ef4641665.png',NULL,'2026-12-21 18:23:42');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('9ab8fb06-27a7-4e86-ac60-f22163cc4239','236cde74-907c-4912-8383-9162ecc49134','db2d820d-2a7f-4899-81b2-899890d68739','image','output','http://127.0.0.1:8080/media/out/2026-12/1797910522083-e44a6179a4cda855.png',NULL,'2026-12-22 11:35:25');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('9d862978-d750-48c8-9ae9-02e45b209775','236cde74-907c-4912-8383-9162ecc49134','79e49765-ab46-4a2b-aaed-682965399125','image','output','http://127.0.0.1:8080/media/out/2026-12/1797847111027-fe3f76948de5bf2a.png',NULL,'2026-12-21 17:58:34');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('d93a866b-9804-40aa-bcaa-d3576af5e0dc','236cde74-907c-4912-8383-9162ecc49134','17df849a-2d54-4267-9b19-47a77c6e19a7','doc','output','http://127.0.0.1:8080/media/out/2026-12/1797847673716-0aaf3194d01ddc35.md',NULL,'2026-12-21 18:07:57');
INSERT INTO `ai_assets` (`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `thumb_url`, `created_at`) VALUES ('ffb06769-6c6d-4749-b41d-9240e1767baf','236cde74-907c-4912-8383-9162ecc49134','b958618f-6599-416f-ac8d-412f9faeba6d','image','output','http://127.0.0.1:8080/media/out/2026-12/1797908984561-30c98a62a9a12521.png',NULL,'2026-12-22 11:09:47');
/*!40000 ALTER TABLE `ai_assets` ENABLE KEYS */;

--
-- Table structure for table `ai_jobs`
--

DROP TABLE IF EXISTS `ai_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_jobs` (
  `id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `project_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `parent_job_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `model_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `provider` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `task_type` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'image',
  `provider_request_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `status` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'queued',
  `prompt` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `negative_prompt` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `params_json` json DEFAULT NULL,
  `ref_images_json` json DEFAULT NULL,
  `result_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `result_urls_json` json DEFAULT NULL,
  `thumb_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `error_msg` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `progress` int NOT NULL DEFAULT '0',
  `cost_actual` decimal(12,4) NOT NULL DEFAULT '0.0000',
  `cancel_requested_at` datetime DEFAULT NULL,
  `upstream_cancel_status` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `started_at` datetime DEFAULT NULL,
  `finished_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_project` (`project_id`,`created_at`),
  KEY `idx_status` (`status`,`created_at`),
  KEY `idx_provider_req` (`provider_request_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_jobs`
--

/*!40000 ALTER TABLE `ai_jobs` DISABLE KEYS */;
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('17df849a-2d54-4267-9b19-47a77c6e19a7','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-doc','mock','doc','mock-17df849a-2d54-4267-9b19-47a77c6e19a7','succeeded','为「云感记忆棉护颈枕」写电商详情页文案：目标人群是长期伏案、睡眠浅的 25-40 岁上班族；要求先打痛点再给卖点，包含 5 个卖点短句、使用场景、材质参数表、以及一句可直接做 banner 的主标题','','{\"tone\": \"轻松种草\", \"format\": \"markdown\", \"length\": \"standard\", \"audience\": \"潜在买家\"}','[]','http://127.0.0.1:8080/media/out/2026-12/1797847673716-0aaf3194d01ddc35.md','[\"http://127.0.0.1:8080/media/out/2026-12/1797847673716-0aaf3194d01ddc35.md\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 18:07:53','2026-12-21 18:07:53','2026-12-21 18:07:57');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('1c769aea-640d-44c0-bb8a-6dd318f787cf','bab580e7-9216-4cab-9258-5b154a0a0f4f',NULL,'mock-image','mock','image','mock-1c769aea-640d-44c0-bb8a-6dd318f787cf','succeeded','赛博朋克机械狐狸漫步星空，画面风格：电影级光影','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"16:9\"}','null','http://127.0.0.1:8080/media/out/2026-12/1797846047634-3615ddd7839cc7bb.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797846047634-3615ddd7839cc7bb.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 17:40:47','2026-12-21 17:40:47','2026-12-21 17:40:51');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('422fcd53-0a41-46d7-a624-a4799032c922','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-video','mock','video','mock-422fcd53-0a41-46d7-a624-a4799032c922','succeeded','城市夜景延时','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"ratio\": \"16:9\", \"duration\": 4}','null','http://127.0.0.1:8080/media/out/2026-12/1797846060301-026d0374e419e280.mp4','[\"http://127.0.0.1:8080/media/out/2026-12/1797846060301-026d0374e419e280.mp4\"]','http://127.0.0.1:8080/media/out/2026-12/1797846060301-33fb4c49aef3de6e.jpg',NULL,100,0.0000,NULL,NULL,'2026-12-21 17:41:00','2026-12-21 17:41:00','2026-12-21 17:41:07');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('47b718be-c7a0-4276-ab70-d7c12efcceb0','236cde74-907c-4912-8383-9162ecc49134',NULL,'seedream-4','ark','image','','failed','refund test','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"size\": \"2K\", \"ratio\": \"1:1\"}','null',NULL,'null',NULL,'未配置 ARK_API_KEY，请在 .env 中填写火山方舟 API Key 后重启后端',100,0.0000,NULL,NULL,'2026-12-21 18:17:54','2026-12-21 18:17:54','2026-12-21 18:17:54');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('5b4a8f7f-d498-4373-a9f4-2c74e9cea413','8662123d-3267-4791-91bf-ac7508c43948',NULL,'mock-image','mock','image','mock-5b4a8f7f-d498-4373-a9f4-2c74e9cea413','succeeded','积分扣费 UI 验收：机甲风城市日落','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"1:1\"}','[]','http://127.0.0.1:8080/media/out/2026-12/1797848618985-18f4164ef4641665.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797848618985-18f4164ef4641665.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 18:23:38','2026-12-21 18:23:38','2026-12-21 18:23:42');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('6de15773-b044-4bdf-a748-f9fb8bba52dd','bab580e7-9216-4cab-9258-5b154a0a0f4f',NULL,'mock-doc','mock','doc','mock-6de15773-b044-4bdf-a748-f9fb8bba52dd','succeeded','??????????:????????,???????','','{\"tone\": \"????\", \"format\": \"markdown\", \"length\": \"standard\", \"audience\": \"????\"}','null','http://127.0.0.1:8080/media/out/2026-12/1797847316251-c7d8deb753e60dc5.md','[\"http://127.0.0.1:8080/media/out/2026-12/1797847316251-c7d8deb753e60dc5.md\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 18:01:56','2026-12-21 18:01:56','2026-12-21 18:02:00');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('79e49765-ab46-4a2b-aaed-682965399125','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-image','mock','image','mock-79e49765-ab46-4a2b-aaed-682965399125','succeeded','赛博朋克雨夜街头的机械九尾狐，霓虹反光，电影级体积光，超细节','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"1:1\"}','[]','http://127.0.0.1:8080/media/out/2026-12/1797847111027-fe3f76948de5bf2a.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797847111027-fe3f76948de5bf2a.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 17:58:30','2026-12-21 17:58:30','2026-12-21 17:58:34');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('8c3a2a3c-a38b-48ae-af33-7eb086058e42','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-video','mock','video','mock-8c3a2a3c-a38b-48ae-af33-7eb086058e42','succeeded','漫剧镜头：雨夜竹林，少年剑客拔刀瞬间，雨滴被刀光切开，镜头从侧面快速推近，动作节奏凌厉，赛璐璐渲染加强','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"ratio\": \"9:16\", \"duration\": 4}','[]','http://127.0.0.1:8080/media/out/2026-12/1797847788569-213ff6ef887c38d5.mp4','[\"http://127.0.0.1:8080/media/out/2026-12/1797847788569-213ff6ef887c38d5.mp4\"]','http://127.0.0.1:8080/media/out/2026-12/1797847788569-262f2f9edae02bf2.jpg',NULL,100,0.0000,NULL,NULL,'2026-12-21 18:09:48','2026-12-21 18:09:48','2026-12-21 18:09:55');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('b958618f-6599-416f-ac8d-412f9faeba6d','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-image','mock','image','mock-b958618f-6599-416f-ac8d-412f9faeba6d','succeeded','日系胶片，独立音乐专辑封面：一个人在空旷的盐湖上背对镜头站立，远处是渐变紫粉色的黄昏，画面有轻微的颗粒感与漏光，情绪化，方形构图，极简，超清细节、专业构图，光影层次丰富，8K 画质、质感细腻，画面风格：日系胶片','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"1:1\"}','[]','http://127.0.0.1:8080/media/out/2026-12/1797908984561-30c98a62a9a12521.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797908984561-30c98a62a9a12521.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-22 11:09:44','2026-12-22 11:09:44','2026-12-22 11:09:47');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('db2d820d-2a7f-4899-81b2-899890d68739','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-image','mock','image','mock-db2d820d-2a7f-4899-81b2-899890d68739','succeeded','国潮插画：一条金色锦鲤跃出青花瓷碗，祥云与水花环绕，朱红底，烫金描边，春节主视觉','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"1:1\"}','[]','http://127.0.0.1:8080/media/out/2026-12/1797910522083-e44a6179a4cda855.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797910522083-e44a6179a4cda855.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-22 11:35:21','2026-12-22 11:35:21','2026-12-22 11:35:25');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('e5282e7b-3a5c-4ac8-95b7-9f89ec55371e','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-image','mock','image','mock-e5282e7b-3a5c-4ac8-95b7-9f89ec55371e','succeeded','积分扣费验证：霓虹灯塔','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"n\": 1, \"ratio\": \"1:1\"}','null','http://127.0.0.1:8080/media/out/2026-12/1797848266952-df012e61a89b166f.png','[\"http://127.0.0.1:8080/media/out/2026-12/1797848266952-df012e61a89b166f.png\"]',NULL,NULL,100,0.0000,NULL,NULL,'2026-12-21 18:17:46','2026-12-21 18:17:46','2026-12-21 18:17:50');
INSERT INTO `ai_jobs` (`id`, `project_id`, `parent_job_id`, `model_id`, `provider`, `task_type`, `provider_request_id`, `status`, `prompt`, `negative_prompt`, `params_json`, `ref_images_json`, `result_url`, `result_urls_json`, `thumb_url`, `error_msg`, `progress`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `started_at`, `finished_at`) VALUES ('faacf25c-a6d6-441b-a398-341b889eeefb','236cde74-907c-4912-8383-9162ecc49134',NULL,'mock-video','mock','video','mock-faacf25c-a6d6-441b-a398-341b889eeefb','canceled','取消测试','低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图','{\"ratio\": \"9:16\", \"duration\": 4}','null',NULL,NULL,NULL,NULL,0,0.0000,'2026-12-21 17:41:09','canceled_before_start','2026-12-21 17:41:09','2026-12-21 17:41:09','2026-12-21 17:41:09');
/*!40000 ALTER TABLE `ai_jobs` ENABLE KEYS */;

--
-- Table structure for table `ai_models`
--

DROP TABLE IF EXISTS `ai_models`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_models` (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '内部模型ID',
  `provider` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '适配器提供方: mock/openai/ark/kling/comfyui',
  `upstream_model` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '' COMMENT '上游真实模型名',
  `task_type` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'image | video',
  `display_name` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(512) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `capabilities_json` json NOT NULL COMMENT '能力描述，前端据此动态渲染表单',
  `cost_per_unit` decimal(12,4) NOT NULL DEFAULT '0.0000',
  `currency` varchar(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CNY',
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '100',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_task` (`task_type`,`enabled`,`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_models`
--

/*!40000 ALTER TABLE `ai_models` DISABLE KEYS */;
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('comfy-local-sd','comfyui','sd15','image','本地 ComfyUI · SD1.5','自建 ComfyUI（http://127.0.0.1:8188），完全离线可控','{\"modes\": [\"t2i\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"1:1\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"long_edge\", \"max\": 1536, \"min\": 512, \"step\": 64, \"type\": \"number\", \"label\": \"长边像素\", \"default\": 1024}, {\"key\": \"steps\", \"max\": 60, \"min\": 10, \"step\": 1, \"type\": \"number\", \"label\": \"采样步数\", \"default\": 28}, {\"key\": \"cfg_scale\", \"max\": 15, \"min\": 1, \"step\": 0.5, \"type\": \"slider\", \"label\": \"CFG 引导\", \"default\": 7}, {\"key\": \"sampler\", \"type\": \"select\", \"label\": \"采样器\", \"default\": \"euler\", \"options\": [{\"label\": \"euler\", \"value\": \"euler\"}, {\"label\": \"dpmpp_2m\", \"value\": \"dpmpp_2m\"}, {\"label\": \"ddim\", \"value\": \"ddim\"}]}, {\"key\": \"seed\", \"max\": 999999999, \"min\": 0, \"step\": 1, \"type\": \"number\", \"label\": \"随机种子（0=随机）\", \"default\": 0}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 0}',0.0000,'CNY',1,70,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('flux-1.1-pro','openai','flux-1.1-pro','image','FLUX 1.1 Pro','通过 OpenAI 兼容网关调用 FLUX，适合写实与商业质感','{\"modes\": [\"t2i\", \"i2i\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"16:9\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"size\", \"type\": \"select\", \"label\": \"输出尺寸\", \"default\": \"1024x1024\", \"options\": [{\"label\": \"1024×1024\", \"value\": \"1024x1024\"}, {\"label\": \"1344×768\", \"value\": \"1344x768\"}, {\"label\": \"768×1344\", \"value\": \"768x1344\"}]}, {\"key\": \"n\", \"max\": 2, \"min\": 1, \"step\": 1, \"type\": \"number\", \"label\": \"生成数量\", \"default\": 1}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 2}',0.2800,'CNY',1,40,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('gpt-image-1','openai','gpt-image-1','image','GPT-Image-1','OpenAI Images 协议，可在 .env 改 BaseURL 指向任意兼容网关','{\"modes\": [\"t2i\", \"i2i\"], \"params\": [{\"key\": \"size\", \"type\": \"select\", \"label\": \"输出尺寸\", \"default\": \"1024x1024\", \"options\": [{\"label\": \"1024×1024 方图\", \"value\": \"1024x1024\"}, {\"label\": \"1536×1024 横图\", \"value\": \"1536x1024\"}, {\"label\": \"1024×1536 竖图\", \"value\": \"1024x1536\"}]}, {\"key\": \"n\", \"max\": 4, \"min\": 1, \"step\": 1, \"type\": \"number\", \"label\": \"生成数量\", \"default\": 1}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 4}',0.3500,'CNY',1,30,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('kling-image-v2','kling','kling-v2','image','可灵图像 v2','快手可灵图像，参考图一致性较强','{\"modes\": [\"t2i\", \"i2i\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"1:1\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"image_fidelity\", \"max\": 1, \"min\": 0, \"step\": 0.05, \"type\": \"slider\", \"label\": \"参考图贴合度\", \"default\": 0.5}, {\"key\": \"n\", \"max\": 4, \"min\": 1, \"step\": 1, \"type\": \"number\", \"label\": \"生成数量\", \"default\": 1}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 3}',0.2500,'CNY',1,50,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('kling-video-v2','kling','kling-v2-master','video','可灵视频 v2 Master','可灵视频生成，支持文生视频与图生视频','{\"modes\": [\"t2v\", \"i2v\"], \"params\": [{\"key\": \"mode\", \"type\": \"select\", \"label\": \"生成模式\", \"default\": \"std\", \"options\": [{\"label\": \"标准 std\", \"value\": \"std\"}, {\"label\": \"高品质 pro\", \"value\": \"pro\"}]}, {\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"16:9\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"duration\", \"type\": \"select\", \"label\": \"时长（秒）\", \"default\": 5, \"options\": [{\"label\": \"5 秒\", \"value\": 5}, {\"label\": \"10 秒\", \"value\": 10}]}, {\"key\": \"cfg_scale\", \"max\": 1, \"min\": 0, \"step\": 0.05, \"type\": \"slider\", \"label\": \"创意强度 cfg\", \"default\": 0.5}], \"supports\": {\"seed\": false, \"batch\": false, \"negative_prompt\": true, \"first_last_frame\": true}, \"max_ref_images\": 1}',4.0000,'CNY',1,60,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('llm-doc','llm','','doc','文档生成 · LLM','走 OpenAI Chat Completions 兼容协议，输出结构化 Markdown 成稿（电商文案 / 脚本 / 简报 / 分镜）','{\"modes\": [\"t2d\"], \"params\": [{\"key\": \"format\", \"type\": \"select\", \"label\": \"产出形态\", \"default\": \"markdown\", \"options\": [{\"label\": \"完整成稿\", \"value\": \"markdown\"}, {\"label\": \"只要大纲\", \"value\": \"outline\"}]}, {\"key\": \"length\", \"type\": \"select\", \"label\": \"篇幅\", \"default\": \"standard\", \"options\": [{\"label\": \"短（约 600 字）\", \"value\": \"short\"}, {\"label\": \"标准（约 1200 字）\", \"value\": \"standard\"}, {\"label\": \"长（约 2500 字）\", \"value\": \"long\"}]}, {\"key\": \"tone\", \"type\": \"select\", \"label\": \"语气\", \"default\": \"专业\", \"options\": [{\"label\": \"专业\", \"value\": \"专业\"}, {\"label\": \"轻松种草\", \"value\": \"轻松种草\"}, {\"label\": \"口语化\", \"value\": \"口语化\"}, {\"label\": \"沉稳克制\", \"value\": \"沉稳克制\"}, {\"label\": \"热血燃向\", \"value\": \"热血燃向\"}]}, {\"key\": \"audience\", \"type\": \"select\", \"label\": \"目标读者\", \"default\": \"通用读者\", \"options\": [{\"label\": \"通用读者\", \"value\": \"通用读者\"}, {\"label\": \"潜在买家\", \"value\": \"潜在买家\"}, {\"label\": \"创作者同行\", \"value\": \"创作者同行\"}, {\"label\": \"投资 / 决策者\", \"value\": \"投资 / 决策者\"}]}], \"supports\": {\"seed\": false, \"batch\": true, \"negative_prompt\": false}, \"max_ref_images\": 0}',0.0200,'CNY',1,800,'2026-12-21 18:01:50');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('mock-doc','mock','mock-writer','doc','本地模拟 · 文档引擎','免 Key 生成结构化 Markdown 骨架，用于跑通文档链路与预览','{\"modes\": [\"t2d\"], \"params\": [{\"key\": \"format\", \"type\": \"select\", \"label\": \"产出形态\", \"default\": \"markdown\", \"options\": [{\"label\": \"完整成稿\", \"value\": \"markdown\"}, {\"label\": \"只要大纲\", \"value\": \"outline\"}]}, {\"key\": \"length\", \"type\": \"select\", \"label\": \"篇幅\", \"default\": \"standard\", \"options\": [{\"label\": \"短（约 600 字）\", \"value\": \"short\"}, {\"label\": \"标准（约 1200 字）\", \"value\": \"standard\"}, {\"label\": \"长（约 2500 字）\", \"value\": \"long\"}]}, {\"key\": \"tone\", \"type\": \"select\", \"label\": \"语气\", \"default\": \"专业\", \"options\": [{\"label\": \"专业\", \"value\": \"专业\"}, {\"label\": \"轻松种草\", \"value\": \"轻松种草\"}, {\"label\": \"口语化\", \"value\": \"口语化\"}]}, {\"key\": \"audience\", \"type\": \"select\", \"label\": \"目标读者\", \"default\": \"通用读者\", \"options\": [{\"label\": \"通用读者\", \"value\": \"通用读者\"}, {\"label\": \"潜在买家\", \"value\": \"潜在买家\"}, {\"label\": \"创作者同行\", \"value\": \"创作者同行\"}]}], \"supports\": {\"seed\": false, \"batch\": true, \"negative_prompt\": false}, \"max_ref_images\": 0}',0.0000,'CNY',1,920,'2026-12-21 18:01:50');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('mock-image','mock','mock-render','image','本地模拟 · 图像引擎','不消耗任何额度，用于跑通全链路（队列 / SSE / 资产库）','{\"modes\": [\"t2i\", \"i2i\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"1:1\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"n\", \"max\": 4, \"min\": 1, \"step\": 1, \"type\": \"number\", \"label\": \"生成数量\", \"default\": 1}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 4}',0.0000,'CNY',1,900,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('mock-video','mock','mock-ffmpeg','video','本地模拟 · 视频引擎','调用本机 ffmpeg 合成测试视频，验证抽帧与封面链路','{\"modes\": [\"t2v\", \"i2v\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"16:9\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"duration\", \"type\": \"select\", \"label\": \"时长（秒）\", \"default\": 4, \"options\": [{\"label\": \"4 秒\", \"value\": 4}]}], \"supports\": {\"seed\": false, \"batch\": false, \"negative_prompt\": true, \"first_last_frame\": true}, \"max_ref_images\": 1}',0.0000,'CNY',1,910,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('seedance-1-pro','ark','doubao-seedance-1-0-pro-250528','video','Seedance 1.0 Pro','火山方舟视频生成，支持文生视频 / 图生视频 / 首尾帧','{\"modes\": [\"t2v\", \"i2v\", \"first_last_frame\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"16:9\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"duration\", \"type\": \"select\", \"label\": \"时长（秒）\", \"default\": 5, \"options\": [{\"label\": \"5 秒\", \"value\": 5}, {\"label\": \"10 秒\", \"value\": 10}]}, {\"key\": \"watermark\", \"type\": \"switch\", \"label\": \"保留水印\", \"default\": false}], \"supports\": {\"seed\": false, \"batch\": false, \"negative_prompt\": true, \"first_last_frame\": true}, \"max_ref_images\": 2}',3.5000,'CNY',1,20,'2026-12-21 17:40:37');
INSERT INTO `ai_models` (`id`, `provider`, `upstream_model`, `task_type`, `display_name`, `description`, `capabilities_json`, `cost_per_unit`, `currency`, `enabled`, `sort_order`, `created_at`) VALUES ('seedream-4','ark','doubao-seedream-4-0-250828','image','Seedream 4.0','火山方舟旗舰图像模型，中文提示词友好，支持参考图编辑','{\"modes\": [\"t2i\", \"i2i\"], \"params\": [{\"key\": \"ratio\", \"type\": \"select\", \"label\": \"画面比例\", \"default\": \"1:1\", \"options\": [{\"label\": \"1:1 方图\", \"value\": \"1:1\"}, {\"label\": \"4:3 横图\", \"value\": \"4:3\"}, {\"label\": \"3:4 竖图\", \"value\": \"3:4\"}, {\"label\": \"16:9 宽屏\", \"value\": \"16:9\"}, {\"label\": \"9:16 手机竖屏\", \"value\": \"9:16\"}, {\"label\": \"21:9 电影感\", \"value\": \"21:9\"}]}, {\"key\": \"size\", \"type\": \"select\", \"label\": \"分辨率档位\", \"default\": \"2K\", \"options\": [{\"label\": \"1K 快速\", \"value\": \"1K\"}, {\"label\": \"2K 标准\", \"value\": \"2K\"}, {\"label\": \"4K 高清\", \"value\": \"4K\"}]}, {\"key\": \"n\", \"max\": 4, \"min\": 1, \"step\": 1, \"type\": \"number\", \"label\": \"生成数量\", \"default\": 1}], \"supports\": {\"seed\": true, \"batch\": true, \"negative_prompt\": true}, \"max_ref_images\": 4}',0.2000,'CNY',1,10,'2026-12-21 17:40:37');
/*!40000 ALTER TABLE `ai_models` ENABLE KEYS */;

--
-- Table structure for table `ai_point_logs`
--

DROP TABLE IF EXISTS `ai_point_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_point_logs` (
  `id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `delta` bigint NOT NULL COMMENT '正数入账 / 负数扣费',
  `balance_after` bigint NOT NULL,
  `kind` varchar(24) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'signup_bonus | recharge | consume | refund',
  `reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `job_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_time` (`user_id`,`created_at`),
  KEY `idx_job` (`job_id`,`kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_point_logs`
--

/*!40000 ALTER TABLE `ai_point_logs` DISABLE KEYS */;
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('01d9d7d8-11ce-48ee-8d8f-4bd584e2927d','78e9a3e1-5f14-4cfe-960d-e9dbbb05ac15',300,300,'signup_bonus','注册赠送体验积分',NULL,'2026-12-21 18:18:05');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('1d99a5e0-3425-44ad-86fb-4fcdb3fb3cac','local-user',300,300,'signup_bonus','注册赠送体验积分',NULL,'2026-12-21 18:17:28');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('368cecbb-8ca8-4013-9b77-3c7d6f4392f6','local-user',-20,1275,'consume','生成 · Seedream 4.0','47b718be-c7a0-4276-ab70-d7c12efcceb0','2026-12-21 18:17:54');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('4f31f9ec-61f7-4d78-a9fd-92f347dc2f68','df522f43-033b-43c3-96e4-784ed052cf6e',300,300,'signup_bonus','注册赠送体验积分',NULL,'2026-12-21 18:22:48');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('5f0d28fd-7637-44a0-9e07-9cc6cb30a5cb','local-user',-5,2285,'consume','生成 · 本地模拟 · 图像引擎','db2d820d-2a7f-4899-81b2-899890d68739','2026-12-22 11:35:21');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('6c1979e4-b84f-4fc3-bb16-fd68620d1a7d','local-user',1000,2295,'recharge','充值 体验包',NULL,'2026-12-21 18:19:19');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('6fa5f20e-05ee-45d1-a5f4-efaf953131ea','78e9a3e1-5f14-4cfe-960d-e9dbbb05ac15',-500,300,'adjust','revert test adjustment',NULL,'2026-12-21 18:46:23');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('898342b3-f6dd-4b28-977b-61a4561dff2b','local-user',-5,295,'consume','生成 · 本地模拟 · 图像引擎','e5282e7b-3a5c-4ac8-95b7-9f89ec55371e','2026-12-21 18:17:46');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('941ba4e7-76cd-4c5b-a297-2e0a2057a274','local-user',-5,2290,'consume','生成 · 本地模拟 · 图像引擎','b958618f-6599-416f-ac8d-412f9faeba6d','2026-12-22 11:09:44');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('961d9def-e422-4438-b1d9-b730077cb8bf','local-user',20,1295,'refund','生成失败，积分已退还','47b718be-c7a0-4276-ab70-d7c12efcceb0','2026-12-21 18:17:54');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('b12bb49f-3e86-4444-bca1-150147e5b732','df522f43-033b-43c3-96e4-784ed052cf6e',-5,295,'consume','生成 · 本地模拟 · 图像引擎','5b4a8f7f-d498-4373-a9f4-2c74e9cea413','2026-12-21 18:23:38');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('b87337b8-5085-4560-a086-f1d01effd57c','local-user',1000,1295,'recharge','充值 体验包',NULL,'2026-12-21 18:17:50');
INSERT INTO `ai_point_logs` (`id`, `user_id`, `delta`, `balance_after`, `kind`, `reason`, `job_id`, `created_at`) VALUES ('c38bca84-f734-4350-b88c-aaa82b3e5019','78e9a3e1-5f14-4cfe-960d-e9dbbb05ac15',500,800,'adjust','运营补偿',NULL,'2026-12-21 18:39:56');
/*!40000 ALTER TABLE `ai_point_logs` ENABLE KEYS */;

--
-- Table structure for table `ai_projects`
--

DROP TABLE IF EXISTS `ai_projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_projects` (
  `id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'local-user',
  `title` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `agent_state_json` json DEFAULT NULL COMMENT 'Agent 分镜/意图状态',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`,`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_projects`
--

/*!40000 ALTER TABLE `ai_projects` DISABLE KEYS */;
INSERT INTO `ai_projects` (`id`, `user_id`, `title`, `agent_state_json`, `created_at`, `updated_at`) VALUES ('236cde74-907c-4912-8383-9162ecc49134','local-user','视频冒烟','{}','2026-12-21 17:40:59','2026-12-21 17:40:59');
INSERT INTO `ai_projects` (`id`, `user_id`, `title`, `agent_state_json`, `created_at`, `updated_at`) VALUES ('72222ddc-ed36-46fd-9c88-b778d826085d','78e9a3e1-5f14-4cfe-960d-e9dbbb05ac15','新用户项目','{}','2026-12-21 18:18:05','2026-12-21 18:18:05');
INSERT INTO `ai_projects` (`id`, `user_id`, `title`, `agent_state_json`, `created_at`, `updated_at`) VALUES ('8662123d-3267-4791-91bf-ac7508c43948','df522f43-033b-43c3-96e4-784ed052cf6e','第一段创作','{}','2026-12-21 18:23:12','2026-12-21 18:23:12');
INSERT INTO `ai_projects` (`id`, `user_id`, `title`, `agent_state_json`, `created_at`, `updated_at`) VALUES ('bab580e7-9216-4cab-9258-5b154a0a0f4f','local-user','冒烟测试','{}','2026-12-21 17:40:47','2026-12-21 17:40:47');
/*!40000 ALTER TABLE `ai_projects` ENABLE KEYS */;

--
-- Table structure for table `ai_settings`
--

DROP TABLE IF EXISTS `ai_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_settings` (
  `k` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '配置键',
  `v` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT '配置值（字符串，JSON 键自行序列化）',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`k`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_settings`
--

/*!40000 ALTER TABLE `ai_settings` DISABLE KEYS */;
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('announcement','本周上新「漫剧分镜」模板与视频首尾帧，积分不足可到后台充值','2026-12-21 18:45:12');
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('recharge_packages','[{\"id\":\"starter\",\"name\":\"体验包\",\"points\":1000,\"price\":9.9,\"tag\":\"先试试水\",\"desc\":\"约 50 张模拟图 / 4 条视频\"},{\"id\":\"creator\",\"name\":\"创作包\",\"points\":5000,\"price\":45,\"tag\":\"最受欢迎\",\"desc\":\"约 250 张图 / 20 条视频\"},{\"id\":\"studio\",\"name\":\"工作室\",\"points\":20000,\"price\":168,\"tag\":\"批量生产\",\"desc\":\"约 1000 张图 / 80 条视频\"}]','2026-12-21 18:45:12');
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('register_enabled','1','2026-12-21 18:45:12');
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('signup_bonus_points','300','2026-12-21 18:45:12');
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('site_name','AI Studio Workbench','2026-12-21 18:45:12');
INSERT INTO `ai_settings` (`k`, `v`, `updated_at`) VALUES ('token_ttl_hours','168','2026-12-21 18:45:12');
/*!40000 ALTER TABLE `ai_settings` ENABLE KEYS */;

--
-- Table structure for table `ai_users`
--

DROP TABLE IF EXISTS `ai_users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_users` (
  `id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `username` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '登录名，唯一',
  `email` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'bcrypt',
  `nickname` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `role` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'user' COMMENT 'user | admin',
  `points` bigint NOT NULL DEFAULT '0' COMMENT '积分余额',
  `status` tinyint NOT NULL DEFAULT '1' COMMENT '1 正常 / 0 停用',
  `last_login_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_users`
--

/*!40000 ALTER TABLE `ai_users` DISABLE KEYS */;
INSERT INTO `ai_users` (`id`, `username`, `email`, `password_hash`, `nickname`, `role`, `points`, `status`, `last_login_at`, `created_at`, `updated_at`) VALUES ('78e9a3e1-5f14-4cfe-960d-e9dbbb05ac15','tester281',NULL,'$2a$10$BARmyUUOClMNCXA01xMXKOGXBKvnPr/IYUUSDep6g4A6PCZFznp8.','测试用户','user',300,1,'2026-12-21 18:18:05','2026-12-21 18:18:05','2026-12-21 18:46:23');
INSERT INTO `ai_users` (`id`, `username`, `email`, `password_hash`, `nickname`, `role`, `points`, `status`, `last_login_at`, `created_at`, `updated_at`) VALUES ('df522f43-033b-43c3-96e4-784ed052cf6e','visual',NULL,'$2a$10$lsZii9WWLjTR1bk9bxCeJOCF5ivvBoypfkNG7PvDUQt7BkdtO3u6a','视觉验收','user',295,1,'2026-12-21 18:22:48','2026-12-21 18:22:48','2026-12-21 18:23:38');
INSERT INTO `ai_users` (`id`, `username`, `email`, `password_hash`, `nickname`, `role`, `points`, `status`, `last_login_at`, `created_at`, `updated_at`) VALUES ('local-user','demo',NULL,'$2a$10$9chjQINw4f0r29PVeAmrMuk4/lqa.tGVuDvUWQ6pit0MJhIqiv0G6','演示用户','admin',2285,1,'2026-12-22 11:12:10','2026-12-21 18:17:28','2026-12-22 11:35:21');
/*!40000 ALTER TABLE `ai_users` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-22 11:57:47
