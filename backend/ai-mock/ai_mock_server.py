"""
신중 - AI 모의(Mock) 서버 v2

진짜 AI 없이 docs/AI_SERVER_SPEC.md 규격대로 "그럴듯한 가짜 답"을 돌려줍니다.
용도: 백엔드·프론트가 AI 완성 전에 전체 흐름을 테스트하기 위함.
실행: python3 ai-mock/ai_mock_server.py   (기본 포트 8600, 바꾸려면 뒤에 포트 번호)
백엔드 연결: .env.local 에 AI_SERVER_URL=http://127.0.0.1:8600

가짜 규칙 (일부러 단순하게):
- /classify : 사진 바이트 길이로 카테고리를 정함 → 같은 사진이면 항상 같은 답 (테스트 재현 가능)
- /verify   : categoryMatch 통과(0.91), OCR은 serialNumber를 그대로 "읽은 척",
              aiGenerated/stolenImage는 의심 없음. reliabilityScore 88.
"""
import base64
import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8600
MODEL_VERSION = "mock-v2"


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            return None

    def do_POST(self):
        req = self._read_json()
        if req is None:
            return self._send(400, {"error": "본문이 JSON이 아닙니다"})

        if self.path == "/classify":
            cats = req.get("categories") or []
            if not cats:
                return self._send(400, {"error": "categories가 비었습니다"})
            try:
                size = len(base64.b64decode(req.get("imageBase64") or ""))
            except Exception:
                size = 0
            idx = size % len(cats)  # 사진 길이에 따라 결정 → 같은 사진이면 같은 답
            second = (idx + 1) % len(cats)
            return self._send(200, {
                "category": cats[idx],
                "confidence": 0.87,
                "candidates": [
                    {"category": cats[idx], "confidence": 0.87},
                    {"category": cats[second], "confidence": 0.08},
                ],
                "modelVersion": MODEL_VERSION,
            })

        if self.path == "/verify":
            serial = req.get("serialNumber")
            checks = {
                "categoryMatch": {"pass": True, "score": 0.91},
                "aiGenerated": {"suspect": False, "score": 0.08},
                "stolenImage": {"suspect": False, "score": 0.10},
            }
            if serial:
                checks["ocrSerial"] = {"text": serial, "match": True}  # 읽은 척
            return self._send(200, {
                "photoVerified": True,
                "reliabilityScore": 88,
                "modelVersion": MODEL_VERSION,
                "checks": checks,
            })

        return self._send(404, {"error": "모르는 주소입니다. /classify 또는 /verify"})

    def log_message(self, fmt, *args):  # 요청 한 줄 로그
        print(f"[mock-ai] {self.address_string()} {fmt % args}")


if __name__ == "__main__":
    print(f"[mock-ai] v2 시작: http://127.0.0.1:{PORT}  (/classify, /verify)")
    HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
