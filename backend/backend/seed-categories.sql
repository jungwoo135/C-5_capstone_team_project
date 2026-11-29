-- ============================================================
-- 카테고리 기본 데이터 (AI 분류 대상 5종) — 두 번 실행해도 안전합니다
-- AI 모델은 이 이름들을 "그대로" 돌려줘야 합니다. (docs/AI_SERVER_SPEC.md)
-- 1번(가전)은 기존 물품들이 참조 중이라 지우지 않고 이름만 통일합니다.
-- ============================================================
USE shinjung;
UPDATE category SET category_name = '가전·디지털' WHERE category_id = 1 AND category_name IN ('가전', '가전·디지털');
INSERT INTO category (category_name) SELECT * FROM (SELECT '의류·패션') t WHERE NOT EXISTS (SELECT 1 FROM category WHERE category_name = '의류·패션');
INSERT INTO category (category_name) SELECT * FROM (SELECT '도서') t WHERE NOT EXISTS (SELECT 1 FROM category WHERE category_name = '도서');
INSERT INTO category (category_name) SELECT * FROM (SELECT '생활·주방') t WHERE NOT EXISTS (SELECT 1 FROM category WHERE category_name = '생활·주방');
INSERT INTO category (category_name) SELECT * FROM (SELECT '기타') t WHERE NOT EXISTS (SELECT 1 FROM category WHERE category_name = '기타');
