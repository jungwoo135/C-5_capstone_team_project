-- ============================================================
-- 신중 DB 마이그레이션 v3 → v4 (기존 데이터를 지우지 않습니다)
--
-- 실행: mysql -h <RDS주소> -u admin -p --ssl-ca=$HOME/global-bundle.pem --ssl-verify-server-cert < backend/backend/migration-v4.sql
-- 두 번 실행해도 안전합니다 (IF NOT EXISTS).
--
-- 추가되는 것: item_authentication.detail_json — AI 검사별 상세 결과(JSON 문자열)
--   예: {"categoryMatch":{"pass":true,"score":0.91},"ocrSerial":{"text":"SN-1234","match":true}}
-- NULL 허용이라 기존 행에는 영향이 없습니다.
-- ============================================================
USE shinjung;
ALTER TABLE item_authentication ADD COLUMN IF NOT EXISTS detail_json TEXT NULL COMMENT 'AI 검사별 상세 결과(JSON)' AFTER reliability_score;
