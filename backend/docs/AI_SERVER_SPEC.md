# Python AI 서버 연동 규격 v2 (김영재 님 참고)

백엔드(Next.js)가 Python AI 서버를 HTTP로 호출합니다. 이 문서의 형식대로만 만들면
백엔드 수정 없이 바로 연결됩니다. 모의 서버 `ai-mock/ai_mock_server.py`가 이 규격의
동작 예시이므로, 똑같이 동작하게 만든 뒤 내용물만 진짜 AI로 바꾸면 됩니다.

## 공통 규칙

- AI 서버는 HTTP 서버이고, 기능(엔드포인트) 2개를 제공합니다: `POST /classify`, `POST /verify`
- 요청·응답 본문은 모두 JSON입니다.
- **제한 시간 8초**: 백엔드는 8초 안에 응답이 없으면 포기(502 처리)합니다. 모델 로딩은
  서버 시작 때 한 번만 하고, 요청 처리 중에는 추론만 하세요.
- 사진은 `imageBase64`(base64 문자열) + `mimeType`(image/jpeg·image/png·image/webp)으로 옵니다.
  Python에서: `base64.b64decode(req["imageBase64"])` → 이미지 바이트.
- 실패 시에는 HTTP 4xx/5xx 코드로 답하면 됩니다. 백엔드가 502로 감싸 사용자에게 안내합니다.
- 백엔드 환경변수 `AI_SERVER_URL`에 **기본 주소**(예: `http://127.0.0.1:8600`)를 넣으면
  백엔드가 `/classify`, `/verify`를 붙여 호출합니다.

## 1. POST /classify — 사진 카테고리 분류

물품 등록 화면에서 "이 사진은 무슨 카테고리인가"를 추천하는 데 씁니다.

**요청**
```json
{
  "imageBase64": "...(사진 base64)...",
  "mimeType": "image/jpeg",
  "categories": ["가전·디지털", "의류·패션", "도서", "생활·주방", "기타"]
}
```
- `categories`: DB에 있는 카테고리 이름 목록. **응답의 카테고리는 반드시 이 목록의 이름을
  글자 그대로** 써야 합니다. 목록에 없는 이름을 돌려주면 백엔드가 오류(502)로 처리합니다.

**응답 (200)**
```json
{
  "category": "가전·디지털",
  "confidence": 0.87,
  "candidates": [
    { "category": "가전·디지털", "confidence": 0.87 },
    { "category": "생활·주방", "confidence": 0.09 }
  ]
}
```
- `category`(필수): 가장 가능성 높은 카테고리. `confidence`(필수): 0~1 숫자.
- `candidates`(선택): 상위 후보들. 주면 화면에서 "혹시 이거?"로 보여줄 수 있습니다.

## 2. POST /verify — 물품 인증 검사

판매자가 "내 물건 진짜예요" 인증을 요청할 때 씁니다.

**요청**
```json
{
  "itemId": 12,
  "authType": "SERIAL",
  "serialNumber": "SN-12345",
  "categoryName": "가전·디지털",
  "imageBase64": "...(사진 base64)...",
  "mimeType": "image/jpeg",
  "imageRef": "3f2a....jpg"
}
```
- `serialNumber`는 없을 수 있습니다(null). `categoryName`은 물품이 등록된 카테고리 —
  사진-카테고리 일치 검사에 사용하세요.
- (참고) 예전 방식 호출에는 `imageBase64` 대신 `imageUrl`(문자열)이 올 수 있습니다.

**응답 (200)**
```json
{
  "photoVerified": true,
  "reliabilityScore": 88,
  "modelVersion": "verify-v0.1",
  "checks": {
    "categoryMatch": { "pass": true, "score": 0.91 },
    "ocrSerial": { "text": "SN-12345", "match": true },
    "aiGenerated": { "suspect": false, "score": 0.08 },
    "stolenImage": { "suspect": false, "score": 0.1 }
  }
}
```
- **필수 2개**: `photoVerified`(true/false 종합 판정), `reliabilityScore`(0~100 숫자).
- `checks`(선택): **구현한 검사만 넣으면 됩니다.** 처음에는 `categoryMatch` 하나만 넣어도
  되고, 아예 빼도 됩니다. 백엔드는 온 것만 저장해 화면에 전달합니다.
  - `categoryMatch`: 사진이 categoryName 물건이 맞는지 (분류 모델 재사용 가능)
  - `ocrSerial`: 사진에서 읽은 글자(text)와 serialNumber 일치 여부(match)
  - `aiGenerated` / `stolenImage`: 의심 여부(suspect)와 점수. **난이도가 높으므로 후순위 —
    못 만들면 빼세요.** 백엔드·앱은 없이도 정상 동작합니다.
- `checks` 전체는 JSON 문자열로 4000자 이하여야 합니다.

## 권장 구현 순서

1. 모의 서버(`python3 ai-mock/ai_mock_server.py`)를 그대로 돌려 백엔드와 연결 확인
2. `/classify`를 진짜 분류 모델로 교체 (사전학습 CNN + 5개 클래스 전이학습 권장)
3. `/verify`의 `categoryMatch`를 같은 모델로 구현 → `photoVerified`/`reliabilityScore` 산출
4. 여유가 되면 `ocrSerial`(예: pytesseract·EasyOCR) 추가
5. `aiGenerated`·`stolenImage`는 시간이 남을 때만

## 점수 제안 (참고)

- `reliabilityScore` = categoryMatch 점수 기반 0~100. 예: `round(score * 100)`,
  OCR 일치 시 +10(최대 100), 불일치 시 -20.
- `photoVerified` = categoryMatch.pass 이고 심각한 의심(suspect)이 없을 때 true.
  규칙은 AI 쪽에서 자유롭게 정하되, 문서로 남겨 주세요.

## 테스트 방법 (AI 서버 단독)

```
curl -X POST http://127.0.0.1:8600/classify -H "Content-Type: application/json" -d '{"imageBase64":"'$(base64 -w0 test.jpg)'","mimeType":"image/jpeg","categories":["가전·디지털","의류·패션","도서","생활·주방","기타"]}'
```
백엔드와 함께 테스트하려면 서버의 `.env.local`에 `AI_SERVER_URL=http://<AI서버주소>:8600`
한 줄을 넣고 `pm2 restart sinjung-backend --update-env` 하면 됩니다.
