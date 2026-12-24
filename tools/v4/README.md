# Drumly 로컬 채보 엔진

원본 파일 한 개를 넣으면 CPU에서 분리와 채보를 수행하고 V4 초급·중급·고급 악보를 만든다. Python 코드 전체는 이 디렉터리에 있다. 기존 V3 파일이나 실험 폴더를 참조하지 않는다. 운영자는 생성한 결과를 확인한 뒤 별도 명령으로 악보를 등록한다.

## 준비

검증 환경은 Windows, Python 3.13, CPU용 PyTorch 2.7.1이다. 저장소 밖의 가상 환경을 활성화한 뒤 프로젝트 루트에서 실행한다. 아래 PowerShell 예제에서 경로는 본인의 위치로 바꾼다. 이미 모델과 의존성이 있는 환경에서는 경로만 설정한다.

~~~powershell
python -m pip install -r tools/v4/requirements.txt
$env:DRUMLY_DEMUCS = "D:\models\955717e8-8726e21a.th"
$env:DRUMLY_DETTATO = "D:\models\drums.onnx"
~~~

환경 변수 대신 `--demucs`와 `--dettato`로 파일 경로를 넘길 수 있다. Demucs의 htdemucs 가중치와 fpp-ableton/dettato-onnx의 drums.onnx를 사용한다. 허용된 두 파일의 SHA-256은 [audio_analysis.py](audio_analysis.py)에 있다. 실행 중 모델 다운로드, 원격 추론, 음원 전송을 수행하지 않는다. 가중치와 사용자 데이터는 Git에 포함하지 않는다.

## 한 곡 채보

~~~powershell
python -B tools/v4/transcribe.py "D:\audio\song.mp3" --title "곡명" --artist "가수" --out "D:\charts\my-song"
pnpm --filter @drumrumrum/score-core convert:v4 "D:\charts\my-song" my-song 1 "D:\charts\my-song.public.json"
~~~

두 번째 명령은 앱 변환 검사용이다. [등록과 발행 절차](../../apps/api/README.md)의 `register-v4`에는 첫 명령의 출력 폴더를 넘긴다. 실행 중 DB를 변경하지 않는다. JSON과 MIDI는 각 난이도의 song.json과 play.mid에 저장한다. MIDI의 시작점은 첫 마디이며 원곡과 맞출 때 song.json의 audioOffsetSec을 적용한다. 브라우저 인쇄는 등록과 발행 후 사용할 수 있다.

| 옵션 | 동작 |
|---|---|
| `--out` | 저장소 외부의 새 디렉터리. 세 난이도 생성이 모두 성공해야 결과를 남긴다. 기존 폴더는 덮어쓰지 않는다. |
| `--cache` | 선택한 외부 경로에 분리 드럼과 대역 정보, 모델 출력을 보관한다. 원본, 모델 식별값과 파일 해시를 확인하고 재사용한다. 생략하면 임시 분석 파일을 정리한다. |
| `--keep-work` | 결과 폴더의 work 아래에 모델 채보, 결합 채보, 1인용 편곡과 V3 JSON을 남긴다. |
| `--threads` | CPU 추론 스레드 수. 기본값은 8이다. |

## 처리 순서

1. [audio_analysis.py](audio_analysis.py)가 로컬 오디오를 44.1 kHz 스테레오로 읽고 Demucs로 드럼을 분리한다. 좌우 합과 차의 대역 에너지를 초당 300회 추출하고 Dettato를 32초 단위로 실행한다. Dettato는 드럼만 듣는 실행과, 보컬과 베이스를 뺀 나머지 악기를 드럼에 섞어 듣는 실행을 한 번씩 한다.
2. [detection.py](detection.py)가 모델이 찾은 타격으로 BPM을 정한다. 백비트에 맞고 모든 타격이 16분음표 격자에 모이는 템포를 고른다. 마디 시작은 백비트와 함께 반주의 화음 변화, 베이스 변화, 크래시 위치로 정한다. 드럼이 3박에 더 맞으면 원곡의 반복성을 비교하고, 4/4를 지지하지 않으면 중단한다. 같은 근거로 4/4 곡 중간에 낀 1~3박 마디도 찾는다. 짧은 마디를 넣어야 나머지 마디 시작이 뚜렷하게 더 맞을 때만 인정한다. 찾은 마디는 song.json의 `shortBars`에 마디 번호와 박 수로 적는다. 5박 마디는 4박과 1박으로 나눠 적는다. 칸 번호와 시간은 [bar_grid.py](bar_grid.py)가 바꾼다.
3. [fusion.py](fusion.py)가 거의 무음인 후보와 스펙트럼이 스네어 몸통에 가까운 킥을 버리고, 남은 타격을 악기별 확률 기준으로 고른다. 같은 순간에 대역 에너지에서도 그 악기의 타격이 잡히면 스네어와 하이햇의 기준을 낮춘다. 고른 타격을 16분음표 격자에 놓는다. 모델은 라이드 한 번을 하이햇으로도 듣고 하이햇 확률을 더 높게 주는 일이 많다. 그래서 같은 칸에 라이드와 하이햇이 함께 있으면 라이드 하나만 적는다. 탐 한 번을 스네어로도 듣는 일이 많다. 그래서 같은 칸에 탐과 스네어가 함께 있으면 스네어 확률이 탐보다 0.2 넘게 높을 때만 스네어를 남긴다. 라이드를 하이햇으로만 듣는 일도 많다. 섞어 들은 결과의 라이드 확률이 높고 음색이 어두운 하이햇이 앞이나 뒤 한 마디에 4번 이상 모이면 라이드로 고쳐 적는다. 스네어나 탐과 겹친 하이햇도 어둡게 들리므로, 그중 하나는 다른 드럼 없이 울려야 한다. Demucs가 작은 라이드를 다른 악기 쪽으로 보내는 일이 있어, 섞어 들은 결과에서 앞이나 뒤 한 마디에 라이드가 6번 이상 나오는 구간만 골라 빠진 라이드를 더한다.
4. [levels.py](levels.py)가 양손 동시 타격, 킥 연속 횟수와 탐 이동을 고려해 1인용으로 정리한다. 고급은 원래 연주에 가까운 채보다. 중급은 고급에서 16분음표 일부를 덜어 낸다. 초급은 원곡이 박을 연주하는 자리에만 8분음표 하이햇을 두고 엇박과 필인을 제한한다. 라이드는 하이햇과 같은 규칙으로 편곡하고, 내보낼 때 원곡에서 가장 가까운 타격을 따라 라이드로 적는다.
5. [signal_audit.py](signal_audit.py)와 [arranger.py](arranger.py)가 강약 변화와 연타를 확인해 V4 세 등급을 내보낸다. run.json에 처리 시간, 타격 수와 모델 환경이 기록된다.

## 검증

~~~sh
python -B -m unittest discover -s tools/v4 -p "test_*.py"
~~~

단위 테스트에는 음원과 모델이 필요 없다. 실제 곡 검증에는 저장소 밖의 사용자 음원을 쓴다. 검증한 세 곡의 결과가 담긴 상위 폴더에는 `pnpm --filter @drumrumrum/score-core verify:v4 "<상위 폴더>"`를 실행한다. 임의의 새 곡은 위의 `convert:v4`로 검증한다. 드럼이 드물거나 템포가 변하는 곡, 3/4나 5/4가 길게 이어지는 곡은 실패하거나 그리드가 어긋날 수 있다.

## 정답과 비교해 채점하기

[benchmark.py](benchmark.py)는 사람이 타격 시점을 표시한 실제 곡으로 정확도를 잰다. 채보 규칙을 바꾸기 전과 후에 실행해 점수를 비교한다.

~~~sh
python -B tools/v4/benchmark.py "<데이터 폴더>" --split dev --json "<새 결과 파일>"
~~~

데이터는 [MDB Drums](https://github.com/CarlSouthall/MDBDrums)의 `annotations`와 `audio/full_mix`를 저장소 밖에 둔다. 라이선스는 비상업적 이용 조건인 CC BY-NC-SA 4.0이다. 곡별 분석 결과는 `cache/<MusicDelta_를 뺀 곡 이름>`에 두며 `--cache`가 만드는 폴더와 형식이 같다. 같은 형식으로 정답을 적으면 다른 곡도 추가할 수 있다.

- 점수는 악기 5종의 F1 평균이다. 정답과 50 ms 안에서 일치한 타격만 맞은 것으로 센다. 채보에 실패한 곡은 모든 타격을 놓친 것으로 센다.
- `bars aligned`는 마디 시작이 정답의 첫 박과 70 ms 안에서 일치한 비율이다.
- `dev` 9곡은 규칙을 조정할 때 쓴다. `holdout` 6곡은 조정한 규칙이 다른 곡에도 통하는지 확인할 때만 쓴다. `other` 8곡은 스윙, 셋잇단음표, 템포 변화가 있어 현재 악보 형식으로 표기할 수 없으므로 참고만 한다.

## 기존 분석 파일로 V4 보정만 다시 실행하기

전체 실행과 별개로 기존 분석 자료를 재사용하는 진입점도 유지한다. 다음 명령은 V3와 분석 자료를 미리 갖춘 경우에 사용한다.

~~~sh
python -B tools/v4/arranger.py --v3 "<한 곡의 V3 폴더>" --analysis "<분석 폴더>" --stem "<분리한 드럼 stem.flac>" --out "<새 V4 곡 폴더>"
~~~

| 입력 | 요구 사항 |
|---|---|
| V3 폴더 | beginner, middle, advanced 각각의 song.json. 동일한 4/4 마디와 짧은 마디, 고정 BPM, 오디오 시작점 |
| 분석 폴더의 bands.npy | 초당 300 프레임, 채널별 10대역씩 총 20대역 |
| dettato/output.npz | 초당 50 프레임의 확률 p와 세기 v, 다른 악기를 섞어 들은 wide_p와 wide_v, 첫 열은 MIDI 27 |
| fusion/conservative-song.json | 동일 그리드의 보수적 결합 채보 |
| pretrained/song.json | 악기별 신뢰도가 있는 모델 추론 결과 |
| 드럼 스템 | 분석 시점과 시작이 같은 분리 음원. 검증에는 44.1 kHz FLAC 사용 |

난이도별 song.json과 play.mid, 곡 단위 evidence.json과 decisions.json을 출력한다. [로컬 등록 절차](../../apps/api/README.md)에서 `register-v4`에 새 V4 곡 폴더 경로를 넘긴다. D1에는 공개 규격으로 변환한 악보만 등록한다.

## 검토할 로직

- `signal_audit.py`의 evidence는 모델 후보와 분리 음원의 어택을 대조한다. 스네어 연타와 킥의 보정 근거를 기록한다. 수치는 정답 확률을 뜻하지 않는다.
- `arranger.py`의 contours는 한 마디 안에서 타격 세기와 대역 에너지가 함께 변하는 구간을 찾는다. 단독 스네어 구간은 스템의 RMS 변화도 반영한다.
- Song.refine, shape, export를 따라가면 고급 채보를 보정한 뒤 초급·중급에 반영하는 규칙과 32분음표 보존 조건을 확인할 수 있다. tie_break_hands는 양손 배치 및 같은 손의 최소 타격 간격을 검사한다.
- 검증 시 각 난이도의 JSON과 MIDI를 이전 출력과 비교하고 `verify:v4`와 브라우저 검사를 실행한다. 세 곡의 일치 검사는 이식 과정의 회귀를 찾는 용도다. 실제 채보 정답률과 난이도는 별도 평가가 필요하다. 4/4가 아닌 박자가 이어지는 구간, 셋잇단음표, 마디를 넘는 강약선은 현재 제약이다.

