"""Tạo mp3 tiếng Nepal bằng Piper (chạy trên máy, không cần key).

Gọi từ scripts/nepali-101/tts.ts. Đọc JSON từ stdin:
  {"out_dir": "...", "models": "...", "espeak": "...", "items": [{"key", "text", "voice"}]}
và ghi <out_dir>/<key>.mp3 cho từng câu (cần ffmpeg).

Giọng:
  piper-ne-google-0  ne_NP-google-medium, speaker 0 (nữ; dữ liệu OpenSLR 43, CC BY-SA 4.0)
  piper-ne-chitwan   ne_NP-chitwan-medium (nam; CC0)

Cài đặt một lần (Python 3.12; PyTorch không cần):
  python3.12 -m venv <venv> && <venv>/bin/pip install "piper-tts>=1.5"
  tải 4 tệp từ huggingface.co/rhasspy/piper-voices, thư mục ne/ne_NP/{google,chitwan}/medium/
  (*.onnx và *.onnx.json) vào <models>.
espeak-ng chỉ nhận đường dẫn dữ liệu ngắn (khoảng 160 ký tự): nếu venv nằm sâu,
tạo symlink ngắn tới <venv>/lib/python3.12/site-packages/piper/espeak-ng-data
và truyền nó qua "espeak".
"""

import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

VOICES = {
    "piper-ne-google-0": ("ne_NP-google-medium", 0),
    "piper-ne-chitwan": ("ne_NP-chitwan-medium", None),
}
# Đọc chậm hơn mặc định một chút cho người mới học; nút 🐢 trên trang còn chậm hơn nữa.
LENGTH_SCALE = 1.1


def main() -> None:
    job = json.load(sys.stdin)
    out_dir = Path(job["out_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    loaded: dict[str, PiperVoice] = {}
    for i, item in enumerate(job["items"], 1):
        model_name, speaker = VOICES[item["voice"]]
        if model_name not in loaded:
            kwargs = {"espeak_data_dir": job["espeak"]} if job.get("espeak") else {}
            loaded[model_name] = PiperVoice.load(str(Path(job["models"]) / f"{model_name}.onnx"), **kwargs)
        voice = loaded[model_name]
        chunks = list(voice.synthesize(item["text"], syn_config=SynthesisConfig(speaker_id=speaker, length_scale=LENGTH_SCALE)))
        pcm = np.concatenate([c.audio_int16_array for c in chunks])
        wav_path = out_dir / f"{item['key']}.wav"
        with wave.open(str(wav_path), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(chunks[0].sample_rate)
            w.writeframes(pcm.tobytes())
        # 0.15 s lặng ở đầu để trình duyệt không nuốt mất âm đầu tiên.
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav_path), "-af", "adelay=150", "-codec:a", "libmp3lame", "-b:a", "64k", str(out_dir / f"{item['key']}.mp3")],
            check=True,
        )
        wav_path.unlink()
        print(f"\r  TTS {i}/{len(job['items'])}", end="", file=sys.stderr, flush=True)
    print(file=sys.stderr)


if __name__ == "__main__":
    main()
