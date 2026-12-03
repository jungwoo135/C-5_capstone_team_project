-- ============================================================
-- 신중 DB 마이그레이션 v5 → v6 (기존 데이터를 지우지 않습니다)
--
-- 실행: mysql -h <RDS주소> -u admin -p --ssl-ca=$HOME/global-bundle.pem --ssl-verify-server-cert < backend/backend/migration-v6.sql
-- 두 번 실행해도 안전합니다 (IF NOT EXISTS).
--
-- 바뀌는 것
--   1. users.region_name 추가 — 가입 시점의 지역 이름을 함께 저장 (코드가 행정구역 개편으로 바뀌어도 표시 가능)
--   2. region_code 는 컬럼은 그대로(VARCHAR 50)이고, API 검증만 "법정동코드 10자리 숫자"로 강화됩니다.
--      기존 계정의 짧은 코드("11", "11680")는 그대로 두며, 프로필에서는 그대로 보입니다.
-- ============================================================
USE shinjung;
ALTER TABLE users ADD COLUMN IF NOT EXISTS region_name VARCHAR(100) NULL COMMENT '지역 이름 (예: 서울특별시 강남구 역삼동). v6 이전 계정은 NULL' AFTER region_code;
