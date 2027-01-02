import type { PluralLocaleMessages } from "./en-US";
import howto from "./guides/ko-KR/howto.json";
export { default as about } from "./guides/ko-KR/app-about.json";
export { default as modBenefits } from "./guides/ko-KR/mod-benefits.json";

const koKR = {
  alternatives: {
    intro:
      "지금 쓰는 앱을 어떤 앱으로 바꿀 수 있을까요? 기능과 지원 파일 형식을 비교하고 작업 방식이 어떻게 달라지는지 살펴보세요.",
    linkTitle: "{{product}} 대안",
    hub: "무료 대안",
    title: "{{product}} 대체 오픈 소스 앱",
    compareApps: "앱 비교",
    guideTitle: "2027년 {{product}} 무료 대체 앱 추천",
    workflow: "주요 기능",
    compare: "비교하기",
    diagram: {
      title: "tldraw와 Excalidraw 비교",
      test: "클립보드 호환성",
      steps:
        "파일 하나를 해당 편집기에서 열고 ‘Triage’ 상자를 드래그해 보세요. 화살표 두 개가 함께 움직여야 합니다. Excalidraw에서 tldraw로 상자 세 개를 복사한 뒤 두 그림을 각각 저장하고 다시 열었습니다. 레이블 세 개가 모두 남아 있었고 상자를 130px 옮기자 두 화살표도 따라 움직였습니다.",
      colors: "채우기 색상",
      fix: "파란색, 보라색, 초록색으로 채운 상자가 tldraw에서는 모두 회색으로 바뀌었습니다. Excalidraw에서 채우기 색상만 바꾸고 다시 복사하자 이번에는 세 가지 색을 구분할 수 있었습니다. 색으로 상태를 나타낼 때는 레이블도 남겨 두세요.",
      original: "Excalidraw 원본",
      imported: "tldraw에 붙여넣은 후",
      retry: "팔레트를 바꾼 후",
      files: "두 번째 파일 쌍 다운로드",
      method:
        "로컬 환경에서 Excalidraw 0.18.1과 tldraw 5.7.0을 사용해 브라우저 붙여넣기를 시뮬레이션했습니다. 버전에 따라 결과가 다를 수 있습니다.",
      download: "{{file}} 다운로드",
    },
    trials: {
      granola:
        "Meetily, Anarlog, Yogurt는 내 컴퓨터에서 통화를 요약할 수 있습니다. 먼저 짧은 연습 통화를 녹음한 다음 이름과 날짜를 확인하세요.",
      "wispr-flow":
        "Linux 테스트에서 Hex는 커서 위치에 붙여넣고 군더더기 단어를 제거했으며 오프라인에서도 계속 작동했습니다. Handy는 단순한 오프라인 음성 입력이고 OpenWhispr은 정리와 번역을 더합니다. 어떤 앱을 선택하든 각 앱에서 같은 이름과 같은 문장을 말하고, 어휘에 추가한 이름을 포함해 작성된 이름을 확인하세요.",
      "openai-skydive":
        "Mac에서는 Freefall이 무료로 Skydive에 가장 가까워요. Opensky, DeskDive, LocalDive는 더 확인이 필요해요. 어느 것을 써 보든 작은 것부터 시작하고 파일을 열어 제대로 됐는지 확인하세요.",
      tldraw:
        "팀원과 함께 아이디어를 빠르게 스케치하려면 종단 간 암호화를 지원하는 Excalidraw의 실시간 공동 편집을 사용해 보세요. 한 파일에서 여러 다이어그램을 페이지별로 정리하려면 tldraw가 편리합니다.",
      "google-docs":
        "WordCraft에서 변경 내용 추적을 켜고 사본을 검토하세요. 팀에서 실시간 공동 편집을 사용한다면 전환 전에 해당 기능을 확인하세요.",
      outlook:
        "MailCraft는 메일, 약속, 연락처, 작업을 한 창에 모았습니다. browser edition은 오프라인 샘플 받은편지함을 열므로 계정을 연결하지 않고도 레이아웃을 살펴볼 수 있습니다. Mac에서는 Get이 Mac edition을 빌드합니다.",
      figma:
        "기존 Figma 파일을 OpenPencil에서 여세요. 공유 라이브러리를 옮기기 전에 FigCraft에서 화면 두 개를 연결해 클릭할 수 있는 프로토타입을 만드세요.",
      "google-photos":
        "Linux x64에서 앨범을 만들고 타임라인과 즐겨찾기를 확인하세요.",
      finder: "사진 폴더에서 타일과 목록을 전환해 보세요.",
      sibelius: "짧은 악보를 입력하고 재생과 기보를 확인하세요.",
      superhuman: "키보드로 대화를 정리한 뒤 다시 찾아보세요.",
      "apple-notes": "메모 세 개에 태그를 달고 본문에서 단어를 검색하세요.",
      chatgpt: "내 모델을 연결하고 자주 쓰는 질문의 답변을 비교하세요.",
      arc: "작업 공간 두 개를 열고 재시작 후 복원되는 탭을 확인하세요.",
      dropbox:
        "두 기기에서 테스트 폴더를 동기화한 뒤 한쪽을 오프라인으로 전환하세요.",
      pitch: "React로 만든 대화형 슬라이드를 발표 화면에서 시험하세요.",
      typora: "마크다운 표와 코드 블록을 편집하면서 미리보기를 확인하세요.",
      "google-chrome":
        "추적기 차단을 켠 상태에서 로그인과 결제 화면을 확인하세요.",
      onenote: "NoteCraft는 노트를 컴퓨터의 앱 안에 보관합니다.",
      "google-sheets":
        "수식과 필터를 시험하세요. 이 버전의 Univer는 Excel 파일을 가져오거나 내보낼 수 없습니다.",
      "vs-code":
        "VS Code (OSS)에서는 한 창에서 Git과 터미널을 함께 쓸 수 있습니다. 필요한 확장 프로그램은 Open VSX에서 찾아보세요. Apple Silicon을 탑재한 Mac에서는 Vim 명령어를 지원하는 Lapce나 Swift로 만든 네이티브 인터페이스를 갖춘 CodeEdit도 선택할 수 있습니다.",
      warp: "터미널을 분할하고 양쪽에서 자주 쓰는 단축키를 시험하세요.",
      "claude-code":
        "모델 제공업체를 연결하고 작은 수정을 요청한 뒤 변경 사항을 검토하세요.",
      manus: "채널이나 예약 작업을 켜기 전에 로컬 세션을 검토하세요.",
      conductor:
        "파일 하나를 수정하도록 요청하고 설명을 Git 변경 내역과 비교하세요.",
      "dbdiagram-io":
        "테이블 두 개를 연결하고 생성된 SQL에서 외래 키를 확인하세요.",
      tableplus: "DBeaver에서 읽기 전용 쿼리를 실행하고 열 형식을 확인하세요.",
      amplitude:
        "PostHog Cloud 프로젝트를 연결하고 같은 기간의 퍼널을 비교하세요.",
      omnigraffle: "DOT 그래프에 가지를 추가하고 자동 배치를 확인하세요.",
      midjourney:
        "예제 워크플로를 실행하고 필요한 모델 파일과 메모리를 확인하세요.",
      "final-cut-pro":
        "두 각도에서 촬영한 인터뷰를 편집하고 컷마다 대화가 맞는지 확인하세요.",
      "ableton-live":
        "비트와 멜로디를 겹치고 반복 지점에서 소리가 끊기는지 들어 보세요.",
      photoshop:
        "레이어가 있는 PSD 복사본에서 마스크를 편집한 뒤 다시 열어 경계와 혼합 결과를 비교하세요.",
      illustrator:
        "중첩 경로가 있는 로고로 인쇄 크기의 곡선과 16픽셀 아이콘을 확인하세요.",
      notion:
        "노트와 데이터베이스로 프로젝트를 재현하고 연결된 레코드와 팀 권한을 확인하세요.",
      capcut:
        "음악에 맞춰 세로 영상을 편집하고 휴대폰에서 구도와 음성 동기화를 확인하세요.",
      gmail:
        "기존 Gmail 계정을 유지하세요. 대화에 답장한 뒤 두 앱의 보낸편지함을 확인하세요.",
      "google-calendar":
        "기존 Google 계정으로 두 캘린더에서 다음 정기 회의 시간을 여러 시간대에 걸쳐 비교하세요.",
      miro: "동료와 의사 결정 트리를 그리고 손그림과 텍스트로 편집하는 도표 중 무엇이 필요한지 확인하세요.",
      "premiere-pro":
        "대화와 음악이 있는 장면을 편집하고 컷마다 소리가 맞는지 확인하세요.",
      pixelmator: "인물 사진에서 마스크 편집과 RAW 색상 조정을 비교하세요.",
      lightroom: "역광 RAW 사진을 현상해 그림자 디테일과 피부색을 확인하세요.",
      "after-effects":
        "짧은 타이틀을 만들어 배경 영상 위에서 타이밍과 투명도를 확인하세요.",
      indesign:
        "여러 단에 걸친 제목을 배치하고 시험 인쇄물에서 줄 바꿈, 도련, 여백을 확인하세요.",
      acrobat:
        "PDF 복사본에서 두 페이지를 옮기고 링크, 텍스트 선택, 보호 설정을 확인하세요.",
      powerpoint:
        "사용자 글꼴과 차트가 있는 슬라이드를 만들고 발표 화면에서 줄 바꿈을 확인하세요.",
      excel:
        "수식이 있는 시트를 복사하고 입력값을 바꿔 합계, 날짜, 반올림을 비교하세요.",
      word: "제목과 표가 있는 문서를 편집하고 다른 컴퓨터에서 페이지 나누기와 글꼴을 비교하세요.",
      todoist:
        "기한이 다른 작업 세 개를 계획하고 작업 시간을 기록한 뒤 내일로 넘어가는 항목을 확인하세요.",
      loom: "짧은 사용법 영상을 녹화하고 작은 글씨, 마이크 음질, 링크 접근 권한을 확인하세요.",
      cursor:
        "테스트 프로젝트에서 작은 변경을 요청하고 차이점을 검토한 후 테스트를 실행하고 수락하세요.",
      datagrip:
        "샘플 데이터베이스에 읽기 전용으로 연결하고 쿼리 결과와 열 유형을 비교하세요.",
      lucidchart:
        "일대다 관계를 그린 뒤 편집 가능한 도표, SQL, 텍스트 소스 중 무엇이 필요한지 정하세요.",
      tinypng:
        "투명 로고와 사진을 압축해 용량을 비교하고 원래 크기에서 경계를 확인하세요.",
      audition:
        "배경음 위에 목소리를 녹음하고 헤드폰으로 소리 깨짐과 갑작스러운 전환을 확인하세요.",
      autocad:
        "치수가 있는 부품을 그리고 인쇄물에서 단위, 치수, 축척을 확인하세요.",
      solidworks:
        "구멍이 두 개인 브래킷을 모델링하고 치수를 변경해 구속 조건이 유지되는지 확인하세요.",
      "substance-3d-painter":
        "UV 경계에 걸쳐 칠한 뒤 여러 각도에서 확인하세요.",
      "substance-3d-designer":
        "반복 재질의 크기를 바꾸고 여러 조명에서 이음새를 확인하세요.",
    },
  },
  guides: {
    mods: "모드",
    appTitle: "첫 데스크톱 앱 사용하기",
    appIntro:
      "Apple Silicon Mac에서 FigCraft를 사용해 보세요. AI 제공업체에 연결하지 않고도 그림을 그리고 저장할 수 있습니다.",
    install: "Agent-Native 설치",
    installBody:
      "다운로드한 DMG를 열고 Agent-Native를 응용 프로그램 폴더로 드래그한 다음 실행하세요. 설정을 건너뛰려면 Set up later와 Start without an agent를 차례로 선택하세요.",
    open: "FigCraft 열기",
    openBody:
      "앱 및 모드(이전 버전에서는 Store)를 열고 FigCraft를 찾아 Get을 선택하세요. My Apps에서 열고 새 파일에 사각형을 그리세요.",
    save: "저장 후 다시 열기",
    saveBody:
      "⌘S를 누르고 폴더를 선택한 다음 저장하세요. 취소했다면 ⌘S를 다시 누르세요. 파일을 닫고 File → Open으로 그림을 확인하세요.",
  },
  store: {
    howto,
    comfyResizeAlt: "ComfyUI의 크기 조절 단계 옆에 표시된 나비 사진의 축소본",
    comfyResizeCaption:
      "ComfyUI가 나비 사진의 크기를 조절하고 결과를 보여 줍니다. 모델은 사용하지 않습니다.",
    codeServerPromoAlt:
      "VS Code (OSS)에서 pricing.ts에 export const dayPassFee = 15; 입력하기.",
    t3PromoAlt:
      "T3 Code가 trail-log 프로젝트에 테스트를 추가하고 테스트를 실행한 뒤 네 개 모두 통과한 결과를 보여 줍니다.",
    photocraftPromoAlt:
      "PhotoCraft에서 Curves를 조정해 산 사진 전체를 밝게 만든 뒤 원래 밝기로 되돌리는 모습.",
    figcraftPromoAlt:
      "FigCraft에서 등대 사진이 Pacific Light 레이아웃 전체로 확장된 뒤 모서리가 둥글어지는 모습.",
    hyperframesPromoAlt:
      "타임라인이 보이는 상태에서 HyperFrames의 “My first video” 시작 프로젝트를 스크럽하는 모습.",
    opencodePromoAlt:
      "가상의 소규모 프로젝트 trail-log가 열린 OpenCode. 메시지 상자에 @src를 입력하면 src 폴더와 해당 TypeScript 및 CSS 파일이 나열되고, 목록이 스크롤된 뒤 상자가 비워집니다.",
    clipsChaptersAlt:
      "Clips의 Copy chapters 모드에 표시된 챕터 5개의 제목과 시작 시간.",
    clipsLoopAlt:
      "Clips의 Loop selection 모드가 대본에서 강조 표시된 구간을 반복 재생하는 모습.",
    cliDesktop: "Agent-Native 데스크톱",
    cliDownload: "{{platform}}용 다운로드",
    cliTitle: "앱을 수정하는 세 가지 방법",
    cliBody:
      "데스크톱 앱에서 모드를 선택하고 받기를 클릭하거나, 터미널에서 명령을 실행하거나, 코딩 에이전트에게 an-mod 스킬로 모드를 적용해 달라고 요청하세요.",
    cliSetup: "스킬 및 CLI 가이드 보기",
    cliTerminal: "터미널",
    cliSkills: "에이전트 스킬",
    optionalMod: "선택 사항인 모드",
    macApp: "Mac 앱입니다.",
    openCodeFiles:
      "OpenCode에서 @src를 입력하면 대화에 추가할 수 있는 파일이 표시됩니다.",
    t3Tests:
      "빈 목록 테스트를 추가한 뒤 T3 Code가 테스트 네 개 모두 통과했다고 표시합니다.",
    exampleAnswer: "예시 답변입니다.",
    fullComparison: "전체 비교 보기",
    modsIntro:
      "모드로 기능을 추가하거나 앱의 디자인과 작동 방식을 바꿀 수 있습니다.",
    modsDescription:
      "앱이나 작업별로 모드를 찾아 변경 사항을 확인하고 Agent-Native에서 여세요.",
    modsWhat: {
      heading: "앱을 내 방식대로 바꿔 보세요",
      intro:
        "사진을 더 크게 보거나 편집기에 새 도구를 추가하고 싶으세요? 아래에서 모드를 고르거나 AI 에이전트에게 만들어 달라고 하세요.",
      all: "전체",
      title: "모드로 오픈소스 앱 맞춤 설정하기",
      body: "다른 사람이 만든 모드를 추가하거나, 원하는 변경 사항을 설명해 에이전트에게 맡기세요. 모드는 언제든지 제거할 수 있고, 내가 만든 모드를 공유해 다른 사람이 쓰게 할 수도 있습니다. 모드는 앱 및 모드에 있는 여러 무료 오픈소스 앱에서 사용할 수 있습니다.",
      developers:
        "개발자에게는 앱 소스 코드 수정 사항을 위한 패키지 관리자와 비슷합니다.",
      guide: "모드 작동 방식",
      darkroomBefore:
        "산속 호수 사진 위에 메뉴가 있고 오른쪽에 패널이 고정되어 있습니다.",
      darkroomAfter:
        "같은 사진이 창을 가득 채우고 색상 패널과 도구가 그 위에 떠 있습니다.",
      with: "{{app}} + {{mod}} 모드",
    },
    univerLimit:
      "이 버전의 Univer에서는 Excel 파일을 가져오거나 내보낼 수 없습니다.",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "피사체 오려내기",
        workflow:
          "macOS 14 이상에서 Apple의 피사체 감지로 배경을 제거하거나 피사체를 선택하세요.",
        alt: "피사체 오려내기",
      },
      "lightcraft-darkroom": {
        task: "Darkroom 테마",
        workflow:
          "보기 → 모양에서 Darkroom을 선택해 플로팅 패널과 얇은 도구 모음을 사용하세요.",
        alt: "Darkroom 테마",
      },
      "figcraft-pdf-page-order": {
        task: "PDF 페이지 순서",
        workflow:
          "파일 메뉴에서 캔버스의 프레임을 옮기지 않고 PDF 순서를 바꾸세요.",
        alt: "PDF 페이지 순서",
      },
      "thread-notifications": {
        task: "스레드별 알림",
        workflow:
          "스레드를 우클릭해 해당 대화만 알림, 소리 또는 무음으로 설정하세요.",
        alt: "스레드별 알림",
      },
      "thread-compaction": {
        task: "에이전트가 기억할 내용 선택",
        workflow:
          "스레드를 우클릭하고 Compaction → Loop를 선택하세요. 매번 스레드 메모로 새로 시작합니다. 루프 아이콘으로 메모를 편집할 수 있으며 전체 기록도 그대로 볼 수 있습니다.",
        alt: "Compaction 메뉴에 Standard, Eager, Stateless, Loop가 있고 Loop가 선택되어 있습니다.",
      },
      captains: {
        task: "에이전트마다 역할 지정하기",
        workflow:
          "사이드바에서 캡틴을 만들고 작업을 설명하세요. 캡틴을 열면 대화를 이어 가거나 캡틴이 만든 스레드를 찾을 수 있습니다.",
        alt: "T3 Code 스레드 위에 표시된 캡틴의 픽셀 초상화.",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "확인이 필요한 작업 모아 보기",
        workflow:
          "홈에서 질문에 답하고 실패한 작업을 확인하거나 대화를 이어 가세요. Customize Foyer에서 카드와 배경을 선택하세요. Fleet과 실시간 활동이 포함됩니다.",
        alt: "받은 편지함과 최근 대화가 있는 홈 화면",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "캔버스에 대화 배치하기",
        workflow:
          "검색 옆의 Fleet을 열고 관련 카드를 끌어서 모으세요. Live로 필터링하거나 제목을 클릭해 대화를 여세요.",
        alt: "한 컴퓨터에 연결된 대화 카드 여섯 개",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "에이전트가 읽고 수정하는 파일 확인하기",
        workflow:
          "대화에서 맥박 아이콘을 누르고 Touched에서 파일을 선택해 기록을 확인하세요. Files의 Follow를 켜면 폴더 이동을 따라갑니다.",
        alt: "대화 옆에 표시된 수정 파일 세 개",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "T3 Code에 컴팩트한 글래스 스타일 워크스페이스 적용",
        workflow:
          "채팅을 기본 한 줄 목록으로 간결하게 보고, / 메뉴에서 스킬을 먼저 열며, 정리된 채팅은 확인 후 보관할 수 있습니다. 워크스페이스 패널과 이미지 전환기가 함께 포함됩니다.",
        alt: "출시 체크리스트 채팅과 워크스페이스 세부 정보가 표시된 컴팩트 스레드.",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "워크스페이스 세부 정보와 사용량을 한 사이드 패널에 모으기",
        workflow:
          "기본 스레드 세부 정보 컨트롤에서 J3에서 영감을 받은 컴팩트한 오른쪽 사이드 패널을 열어 워크스페이스 세부 정보와 사용량을 함께 확인하고 필요한 섹션만 펼쳐 보세요.",
        alt: "사이드 패널에 표시된 워크스페이스와 사용량.",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "이미지 그룹 사이를 바로 이동하기",
        workflow:
          "데스크톱용 T3 Code에서 이미지 그룹을 열고 미리보기 아래의 이름 붙은 버튼을 클릭해 원하는 이미지로 바로 이동하세요. 화살표 키도 그대로 작동합니다.",
        alt: "Dusk.png와 Sunrise.png 사이에서 Glacier.png가 선택되어 있습니다.",
      },
      "actual-budget-check-balances": {
        task: "YNAB 내보내기 파일을 가져오기 전에 확인하기",
        workflow:
          "Import my budget → nYNAB → Check balances without importing을 선택한 다음 플랜의 JSON 내보내기 파일을 고릅니다. 기록된 잔액과 거래 합계가 다른 계좌는 Different로 표시되어 맨 위에 나옵니다. 합계에는 미래 날짜의 거래도 포함되므로 내보낸 날짜 때문에 차이가 날 수 있습니다. 이전 화면으로 돌아가 파일을 다시 선택하기 전에는 아무것도 가져오지 않습니다.",
        alt: "Check balances 창에 계좌 세 개가 있습니다. Everyday Card는 Different, 나머지 두 개는 Matches로 표시됩니다.",
      },
      "actual-budget-find-repeats": {
        task: "두 번 입력했을 수 있는 결제 찾기",
        workflow:
          "계좌를 열고 검색과 필터를 지운 뒤 계좌 메뉴에서 Find possible duplicates를 선택합니다. 거래처, 날짜, 금액이 같은 출금이나 입금이 위아래로 나란히 표시됩니다. 똑같은 거래가 둘 다 맞을 수도 있으니 삭제하기 전에 메모를 확인합니다. 거래를 수정한 뒤에는 다시 실행합니다.",
        alt: "Everyday Card에 영화관, 주유소, 식료품점에서 결제한 같은 거래가 세 쌍 표시되어 있습니다.",
      },
      "mailcraft-split-inbox": {
        task: "MailCraft 샘플 받은편지함에서 분리된 탭 사용해 보기",
        workflow:
          "샘플 받은편지함에서 By Date 메뉴를 열고 Split inbox를 선택하세요. 메시지 위에서 Direct와 Lists 사이를 전환할 수 있습니다. Esc를 누르면 이동 없이 모든 샘플 메시지를 다시 함께 볼 수 있습니다.",
        alt: "MailCraft 예시 받은편지함의 Direct 탭. 동료가 보낸 메시지만 있고 뉴스레터는 없다.",
        detailAlt: "같은 받은편지함의 Lists 탭. 뉴스레터와 자동 알림이 있다.",
      },
      "figcraft-swatch-pinning": {
        task: "브랜드 색상을 클릭 한 번으로 쓰기",
        workflow:
          "레이어를 선택하고 Fill 색상 선택기를 엽니다. 색상 견본을 마우스 오른쪽 버튼으로 클릭하고 Pin swatch를 선택합니다. 고정한 견본은 맨 앞으로 이동하고, 여기의 청록색, 남색, 빨간색처럼 윤곽선이 생깁니다. 견본을 클릭하면 적용됩니다. 고정을 해제하려면 견본을 마우스 오른쪽 버튼으로 클릭하고 Unpin swatch를 선택합니다.",
        alt: "색상 선택기의 격자 맨 앞에 윤곽선이 있는 고정 견본 세 개가 있고, Pin swatch 메뉴가 열려 있습니다.",
      },
      "figcraft-export-presets": {
        task: "포스터를 세 가지 PNG 크기로 내보내기",
        workflow:
          "Festival poster를 선택하고 Export 옆의 +를 클릭합니다. Presets를 열고 PNG 1x, 2x, 3x를 선택합니다. 행 세 개가 생기고, 큰 크기에는 @2x와 @3x 접미사가 붙습니다. Export Festival poster를 클릭합니다. 이 세트를 빼려면 체크된 항목을 다시 선택하거나 마지막 선택을 실행 취소합니다.",
        alt: "Festival poster가 선택되어 있고, 닫힌 Presets 버튼 아래에 1x, 2x, 3x PNG 내보내기 행이 있습니다.",
      },
      "code-server-modern-workbench": {
        task: "편집기를 벗어나지 않고 함수에 대해 질문하기",
        workflow:
          "welcome.ts의 24–27행을 선택하고 Cmd+K를 누릅니다(Windows와 Linux에서는 Ctrl+K). 질문을 입력하고 @welcome.ts:24-27 라벨을 확인한 뒤 Return을 누릅니다. 질문이 채워진 상태로 Agents 패널이 열리며, 바로 보낼 수 있습니다. Esc를 누르면 입력 상자가 닫힙니다.",
        alt: "강조 표시된 함수 위에 @welcome.ts:24-27 라벨이 붙은 질문 상자가 있습니다.",
      },
      "excalidraw-select-branch": {
        task: "릴리스 파이프라인 순서도에서 한 분기 옮기기",
        workflow:
          "Staging Build 상자를 마우스 오른쪽 버튼으로 클릭하고 ‘분기 선택’을 선택합니다. Staging Build, Canary 10%, Prod Release와 그 사이의 화살표가 한꺼번에 선택됩니다. 이 분기를 빈 공간으로 드래그하면 Preview Deploy 분기는 제자리에 남고 CI Checks에서 이어진 화살표도 그대로 연결됩니다. 선택한 부분의 색을 바꾸거나 이동을 실행 취소할 수 있고, 캔버스의 빈 곳을 클릭하면 선택이 해제됩니다.",
        alt: "Excalidraw의 CI/CD Release Pipeline 순서도에서 Staging Build, Canary 10%, Prod Release와 연결 화살표가 하나의 분기로 선택되어 Preview Deploy 분기 아래로 함께 이동해 있습니다.",
      },
      "excalidraw-insert-equation": {
        task: "보드에 표준편차 공식 넣기",
        workflow:
          "도구 모음에서 ‘다른 도구’를 열고 Equation을 선택합니다. LaTeX 입력란의 예시를 아래 샘플로 바꿉니다. 미리 보기가 나타나면 Enter를 누릅니다. σ, 긴 제곱근, i = 1부터 N까지의 합이 있는 수식이 보드에 놓입니다. 아무것도 추가하지 않고 입력란을 닫으려면 ‘취소’를 클릭합니다.",
        alt: "Population standard deviation이라는 제목의 어두운 Excalidraw 보드에서 점수에 관한 파란색 질문 아래에 시그마의 제곱근 공식이 크게 조판되어 있습니다.",
      },
      "squoosh-crop-freely": {
        task: "산 사진을 능선에 맞춰 자르기",
        workflow:
          "Edit 패널에서 Crop을 클릭합니다. 프레임의 모서리와 가장자리를 드래그해 능선에 맞추거나, 안쪽을 드래그해 프레임을 옮깁니다. 프레임 바깥에서 드래그하면 새 프레임이 그려집니다. 아래에 표시되는 크기(예: 640 × 440 px)를 확인합니다. Apply를 클릭하면 양쪽 모두 잘리고, Esc를 누르면 사진이 그대로 유지됩니다. 사진 전체를 되돌리려면 Crop을 다시 클릭한 다음 Reset과 Apply를 차례로 클릭합니다.",
        alt: "Squoosh에서 능선 일부만 남기고 자른 산 사진. Edit 패널의 Crop 옆에 640 × 440이 표시되어 있습니다.",
      },
      "photocraft-keep-the-warp": {
        task: "휘어진 사진을 휘어짐 그대로 교체",
        workflow:
          "PSD를 열고 휘어진 스마트 오브젝트를 선택한 뒤 콘텐츠 교체를 선택하세요. 새 사진을 고르면 같은 곡선을 따릅니다. 실행 취소하면 이전 사진으로 돌아오고 다시 실행하면 새 사진으로 돌아옵니다. PSD를 저장해 다시 열어도 휘어짐은 그대로 있습니다. 이 예시의 물결 모양에는 4×2 워프 메시를 사용했습니다.",
        alt: "PhotoCraft에서 휘어진 스마트 오브젝트의 콘텐츠 교체 후에도 녹색과 금색의 성운이 같은 물결을 따릅니다.",
        beforeAlt:
          "모드가 없으면 Sheet 레이어의 새 성운이 평평하게 표시됩니다.",
      },
      "photocraft-smooth-brush": {
        task: "눈에 보이는 모서리가 적은 빠른 곡선 그리기",
        workflow:
          "작은 브러시로 곡선을 빠르게 그린 다음 실행을 취소하세요. 모드를 켰을 때와 껐을 때 같은 경로를 그려 보세요. 모드를 켜면 꺾이는 부분이 더 둥글게 보였습니다.",
        alt: "PhotoCraft에서 작은 브러시로 몬타라 등대 사진의 하늘에 빠르게 그린 검은 필기체 장식 곡선입니다. Smooth brush를 사용하면 곡선이 더 둥글어집니다.",
        beforeAlt:
          "Smooth brush가 없는 PhotoCraft에서는 같은 검은 장식 곡선이 마우스 위치가 이어지는 지점에 모서리를 보입니다.",
      },
      "photocraft-turbo": {
        task: "PSD 열기, PNG 내보내기, 이미지 크기 조절 속도 향상",
        workflow:
          "레이어가 있는 PSD 열기, 레이어 합성, PNG 내보내기, 쌍입방 방식의 크기 조절이 빨라집니다. 그래프는 다른 이미지로 측정했습니다. Turbo는 동일한 픽셀 행을 재사용하므로 일반 사진보다 반복 무늬에서 효과가 더 큽니다.",
        alt: "Chrome에서 4,400만 화소 사진 크기 조절에 PhotoCraft는 2.29초, Turbo는 1.06초가 걸렸습니다.",
        detailAlt:
          "반복 무늬 이미지에서 PhotoCraft와 Turbo의 소요 시간은 각각 PSD 열기 1.75초와 0.73초, PNG 내보내기 2.04초와 0.53초, 크기 조절 2.22초와 0.51초입니다.",
        actionAlt:
          "이미지 크기에서 비율을 고정하고 3,840 × 2,880픽셀과 쌍입방을 선택한 모습입니다.",
      },
      "photocraft-check-fringes": {
        task: "누끼 가장자리의 헤일로 찾기",
        workflow:
          "Select and Mask에서 View Mode 아래의 Check fringes를 체크합니다. 이 해안 누끼에는 “24 light · 0 dark halo regions”라고 표시됩니다. 목록에서 “Light halo · 1140 px”를 클릭하면 해당 가장자리가 확대됩니다. Check fringes의 체크를 해제하면 이전 보기로 돌아갑니다. 이 검사는 픽셀을 편집하지 않습니다.",
        alt: "PhotoCraft의 Select and Mask에서 Check fringes를 켠 화면입니다. 어두운 매트 위에 카메라 누끼가 있고, 헤일로 영역이 시안색과 마젠타색 상자로 표시되며 영역 목록이 보입니다.",
      },
      "lightcraft-focus-peaking": {
        task: "어느 디테일이 선명하게 찍혔는지 확인하기",
        workflow:
          "Loupe에서 사진을 열고 View → Loupe Overlay → Focus Peaking을 선택합니다. 호박색 표시가 가장 선명한 나무 윤곽과 물에 비친 모습을 따라 나타나고, 덜 선명한 부분은 그대로 남습니다. Esc를 누르면 꺼집니다. 사진과 편집 내용은 바뀌지 않습니다.",
        alt: "LightCraft에서 연 호수에 비친 상록수 풍경 사진으로, 나무 윤곽과 물에 비친 모습에 호박색 초점 표시가 있습니다.",
      },
      "lightcraft-blink-compare": {
        task: "산 사진의 두 버전을 번갈아 보기",
        workflow:
          "사진 두 장을 선택한 상태에서 View → Compare를 선택한 다음 View → Before/After → Blink Compare를 선택합니다. 두 사진이 같은 자리에서 계속 번갈아 나타나고, 라벨에 지금 보이는 사진의 이름이 표시됩니다. 여기서는 “Candidate · Matterhorn.png”입니다. 능선과 구름이 어긋나는 부분이 있는지 살펴봅니다. Esc를 누르면 나란히 보기로 돌아갑니다. 깜박임 비교는 별점을 매기거나 사진을 편집하지 않습니다.",
        alt: "LightCraft의 단일 화면에 Candidate · LC01249.JPG 라벨이 붙은 보라색 꽃 사진 한 장이 있고, 아래 필름스트립에는 그 사진의 두 버전이 있습니다.",
      },
      "vectorcraft-compare-gaps": {
        task: "한 줄에서 간격이 벌어진 배지 찾기",
        workflow:
          "가운데 줄의 배지 여섯 개를 선택하고 Object → Align → Compare Gaps를 선택합니다. 넓은 간격이 주황색 띠로 채워지고 “Gap 48 px, typical 24 px” 라벨이 붙으며, 상태 표시줄에는 간격 5개 중 4번째라고 표시됩니다. Esc를 누르면 띠가 사라집니다. 도형과 선택 상태는 그대로입니다.",
        alt: "VectorCraft에서 색색의 타일 여섯 개가 한 줄로 선택되어 있고, 넓은 간격 한 곳에 Gap 48 px, typical 24 px 라벨이 붙은 주황색 띠가 있습니다.",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "PNG로 내보내기 전에 반 픽셀 가장자리 잡아내기",
        workflow:
          "아무것도 선택하지 않은 상태에서 File → Export → Flag Fractional Edges를 선택하면 전체 그림을 검사합니다. 여기서는 상태 표시줄에 “3 objects have fractional edges at 1x”라고 표시됩니다. 그 위에 마우스를 올리면 목록이 나타납니다. “Cafe: left, right 0.5 px”처럼 라벨이 각 문제를 알려 줍니다. 아무것도 이동하지 않습니다. Esc를 누르면 표시가 지워집니다.",
        alt: "VectorCraft에 색색의 아이콘 배지가 세 줄로 놓여 있고, 그중 세 개에 주황색 점선 윤곽선과 가장자리의 소수점 값을 알려 주는 라벨이 있습니다.",
      },
      "squoosh-presets": {
        task: "웹 페이지 배너에 쓸 사진 용량 줄이기",
        workflow:
          "사진을 열고 Compress 옆 메뉴에서 Web hero를 선택합니다. Squoosh가 품질 48의 AVIF로 전환되고, 2.85 MB였던 이 등대 사진이 212 kB로 줄어듭니다. Avatar는 품질 80의 WebP를 사용하며 406 kB가 됩니다. 구분선을 나무 위로 드래그해 세부 묘사를 비교합니다. Quality 슬라이더를 움직이면 메뉴가 Custom으로 바뀝니다.",
        alt: "Squoosh의 레서판다 사진에 Web hero 레시피가 선택되어 있고, 품질 48의 AVIF로 파일이 원본보다 82% 작아졌습니다.",
      },
      "openpencil-preview-breakpoints": {
        task: "쇼핑 페이지가 휴대폰에 어떻게 맞는지 확인하기",
        workflow:
          "페이지가 담긴 프레임을 선택하고 View → Preview breakpoints를 선택합니다. 쇼핑 페이지가 390, 768, 1280픽셀 너비로 표시됩니다. 상품 네 개는 데스크톱에서는 한 줄에 놓이고, 태블릿에서는 두 줄이 되며, 휴대폰에서는 한 열로 쌓입니다. 각 너비에서 Add to bag 버튼을 확인한 뒤 Esc를 눌러 편집으로 돌아갑니다.",
        alt: "결제 페이지가 390, 768, 1280픽셀의 휴대폰, 태블릿, 데스크톱 너비로 나란히 표시됩니다.",
      },
      "excalidraw-code-window": {
        task: "다이어그램 옆에 함수 보여주기",
        workflow:
          "도구 모음에서 코드 창 버튼을 클릭합니다. 샘플 코드가 담긴 어두운 창이 보드의 빈 곳에 나타납니다. 이 예에서는 API Request Pipeline 다이어그램의 Auth Middleware 아래입니다. 코드를 두 번 클릭해 전부 선택한 뒤 verifyToken 같은 원하는 함수로 바꿉니다. Esc를 눌러 입력을 마치면 구문 색상이 표시됩니다. 창을 없애려면 창을 선택하고 Delete를 누릅니다.",
        alt: "Client Request, Rate Limiter, Auth Middleware, Orders API가 담긴 Excalidraw의 API Request Pipeline 다이어그램 아래에 verifyToken 함수가 들어 있는 어두운 TypeScript 코드 창이 있습니다.",
      },
      "photocraft-history-wipe": {
        task: "편집 결과를 원본 사진과 비교하기",
        workflow:
          "History 패널을 엽니다. 위쪽 목록에는 처음에 파일을 열었을 때의 스냅샷이 선택되어 있습니다. Pin Wipe를 클릭합니다. 왼쪽에는 청록색과 노란색의 원본 포스터가, 오른쪽에는 흑백 포스터가 표시됩니다. 제목 위로 핸들을 드래그해 글자를 비교합니다. Esc를 누르면 비교가 닫히고 편집 내용은 그대로 남습니다.",
        alt: "PhotoCraft의 서핑 영화 포스터가 구분선으로 나뉘어, 왼쪽에는 청록색과 노란색의 원본이, 오른쪽에는 흑백 편집본이 보입니다.",
      },
      "excalidraw-slides": {
        task: "화이트보드로 제품 릴리스 발표하기",
        workflow:
          "보드에서 보여주려는 부분마다 프레임을 그립니다. 메뉴에서 Present frames를 선택하거나 Alt+P(Mac에서는 Option+P)를 누르고, 화살표 키나 구석의 화살표로 프레임 사이를 이동합니다. 이 릴리스 발표에는 프레임이 세 개 있으며, Q2 Launch Roadmap과 Release Architecture를 거쳐 3 / 3의 Rollout Gates로 이어집니다. 특정 슬라이드부터 시작하려면 먼저 해당 프레임을 선택합니다. Esc를 누르면 보드로 돌아갑니다.",
        alt: "세 장 중 세 번째 프레젠테이션 프레임에 10% Canary, 50% Cohort, 100% GA 단계가 담긴 Rollout Gates와 구석의 3 / 3 카운터가 표시되어 있습니다.",
      },
      "photocraft-darkroom": {
        task: "사진의 색상에 집중하기",
        workflow:
          "Darkroom Layout에서 사진 자체를 보며 색상 조정을 판단합니다. Color & Tone에서 범위를 선택하고 채도 슬라이더를 조금씩 움직입니다. 하늘뿐 아니라 산의 그림자도 살펴서 진한 파랑이 바위의 디테일을 뭉개지 않게 합니다.",
        alt: "Layers 패널과 Color Adjustments 패널 사이에 PhotoCraft 캔버스를 채운 산호수 사진.",
      },
      "appflowy-export-markdown": {
        task: "메모 폴더를 Markdown으로 내보내기",
        workflow:
          "페이지나 공간 옆 메뉴를 열고 Export Markdown을 선택합니다. 새 폴더의 대상을 선택한 뒤 텍스트 편집기에서 제목과 목록과 코드 블록을 확인합니다. 전체 워크스페이스라면 Settings 아래 Manage data에서 시작합니다. 데이터베이스와 첨부 파일은 AppFlowy에 남습니다.",
        detailAlt:
          "Markdown 파일 트리 옆에 열린 Release plan.md에 내보낸 체크리스트, 배포 일정표, 코드 블록이 표시됩니다.",
        alt: "체크리스트와 표가 있는 릴리스 계획 옆 Export Markdown 명령.",
        link: "메모 모음을 내보내는 방법에 대해 이야기하는 AppFlowy 사용자",
      },
      "dbeaver-copy-mermaid": {
        task: "데이터베이스 다이어그램을 README에 복사하기",
        workflow:
          "DBeaver의 데이터베이스 탐색기에서 관련 테이블을 선택하고 마우스 오른쪽 버튼으로 Copy Mermaid를 선택합니다. 붙여넣기 전에 생성된 Markdown과 다이어그램을 비교합니다. 열이 변경되면 코드 옆에서 다이어그램을 텍스트로 편집할 수 있습니다.",
        detailAlt:
          "DBeaver에 고객, 주문, 영수증의 관계도와 Mermaid 코드가 나란히 표시되고 클립보드에 복사했다는 메시지가 보입니다.",
        alt: "외래 키로 연결된 Teams와 projects와 milestones와 Mermaid 소스가 나란히 있는 화면.",
        link: "DBeaver에 Mermaid 다이어그램을 요청하는 글",
      },
      "excalidraw-highlight-words": {
        task: "단락의 일부 강조하기",
        workflow:
          "텍스트 상자를 두 번 클릭하고 “before Friday deploy”나 “Session Cache”처럼 표시할 단어만 선택합니다. 왼쪽 패널의 Highlight 아래에서 색상을 고릅니다. 마감일이 변경되면 문장을 제자리에서 편집합니다. 강조 부분 안을 클릭하면 단락의 나머지를 움직이지 않고 색상을 바꾸거나 지울 수 있습니다.",
        alt: "Excalidraw의 Auth & Session Architecture 다이어그램 속 한 메모에서 “before Friday deploy”는 노란색, “Session Cache”는 녹색으로 강조되어 있습니다.",
        link: "단어 수준 강조를 원한 Excalidraw 사용자의 글",
      },
      "excalidraw-run-diagram": {
        task: "사진 업로드 과정을 단계별로 따라가기",
        workflow:
          "Originals를 클릭하고 옆에 나타나는 재생 버튼을 누르세요. 빛이 화살표를 따라 이동하다가 Upload topic에서 나뉘어 Gallery와 Photo index에 도착합니다. Gallery로 가는 화살표 끝을 Review로 드래그하고 다시 재생하세요. 이번에는 빛이 Gallery 대신 Review에 도착합니다. 중간에 멈추려면 Escape를 누르세요.",
        alt: "Excalidraw에서 사진 업로드 다이어그램이 단계별로 재생됩니다. 화살표를 Gallery에서 Review로 드래그하자 다이어그램이 새 경로로 다시 재생됩니다.",
      },
      "excalidraw-paste-table": {
        task: "스프레드시트 셀을 표로 붙여넣기",
        workflow:
          "머리글 행을 포함해 스프레드시트 범위를 복사합니다. Excalidraw 캔버스에 붙여넣고 붙여넣기 대화상자에서 Table을 선택합니다. 여기서는 API Release Readiness 아래에 각 서비스의 담당자, 지연 시간, 릴리스 상태가 표로 붙여넣어집니다. 값을 바꾸려면 셀을 두 번 클릭하고 Enter를 눌러 텍스트를 편집합니다.",
        detailAlt:
          "Excalidraw 캔버스에 붙여넣은 API Release Readiness 표의 확대 보기로, Auth API, Billing Worker, Search Index, Webhook Queue의 Service, Owner, Latency, Status가 표시되어 있습니다.",
        alt: "Excalidraw의 API Release Readiness 보드에 Auth API, Billing Worker, Search Index, Webhook Queue의 Service, Owner, Latency, Status를 정리한 표가 붙여넣어져 있습니다.",
        link: "편집 가능한 표를 요청한 Excalidraw 커뮤니티의 요청",
      },
      "figcraft-compare-gaps": {
        task: "카드 사이 간격 측정하기",
        workflow:
          "형제 레이어 줄이나 그 둘레 프레임을 선택하고 View → Compare gaps를 선택합니다. 인접한 카드 사이 거리를 읽습니다. 마지막 간격은 36픽셀이고 나머지는 24픽셀이어서 이 줄의 리듬이 어디서 깨지는지 정확히 알 수 있습니다.",
        alt: "간격이 24픽셀, 24픽셀, 36픽셀인 상품 카드 네 장과 빨간색으로 표시된 마지막 거리.",
      },
      "figcraft-merge-shades": {
        task: "비슷한 색상 통합하기",
        workflow:
          "정리할 프레임을 선택하고 Edit → Merge shades를 선택합니다. FigCraft가 비슷한 색상을 그룹화하고 각 그룹에서 가장 흔한 색상을 제안합니다. 디자인 시스템이 지정한 색상이 있으면 다른 견본을 선택하고 병합 전에 그룹을 검토합니다.",
        alt: "Merge shades 패널에 비슷한 회색과 보라색과 녹색 견본 그룹이 보이는 금융 대시보드.",
        link: "비슷한 색상을 다루는 방법에 대해 이야기하는 Figma 디자이너",
      },
      "figcraft-explode-layers": {
        task: "뒤에 가려진 레이어 선택하기",
        workflow:
          "현재 프레임을 기울이고 레이어 사이를 벌리세요. 틈으로 보이는 레이어를 선택하세요. 문서는 그대로 유지됩니다.",
        beforeAlt: "평면으로 본 프레임 안에 레이어가 겹쳐 있습니다.",
        alt: "같은 프레임이 3D로 기울어져 레이어 사이에 틈이 보입니다.",
      },
      "figcraft-simulate-colorblindness": {
        task: "페이지에서 헷갈리기 쉬운 색 확인하기",
        workflow:
          "View → Color vision을 열고 Deuteranopia를 선택하세요. 버튼과 사진을 원본과 비교하세요. 색으로만 구분되는 부분이 있으면 레이블이나 아이콘을 추가하세요. Normal로 돌아가면 원래 색을 확인할 수 있습니다.",
        alt: "Deuteranopia 미리보기의 여행 페이지. 빨간 버튼과 빨간 꽃이 올리브색으로 보입니다.",
        beforeAlt:
          "Normal 모드의 같은 여행 페이지. 빨간 버튼, 분홍빛 사막 하늘, 빨갛고 노란 꽃이 보입니다.",
        link: "Figma 디자이너가 사용하는 색각 도구",
      },
      "figcraft-stress-test-text": {
        task: "번역 전에 버튼 라벨 테스트하기",
        workflow:
          "프레임을 선택하고 Text → Stress test text를 선택합니다. 약 35% 더 긴 임시 복사본이 원본 옆에 나타납니다. 두 주문 버튼을 비교하고 잘린 글자나 두 번째 줄이 있는지 살펴본 뒤 여유 공간을 결정합니다.",
        alt: "커피 주문 화면과 제목과 버튼 텍스트가 더 이상 맞지 않는 더 긴 악센트 버전.",
        link: "언어별 레이아웃을 확인하는 방법을 이야기하는 디자인 팀",
      },
      "zed-test-screenshot": {
        requires:
          "Apple Silicon Mac 전용입니다. Apple의 Command Line Tools, Rust, CMake, Node.js 22.18 이상과 16GB의 여유 공간이 필요합니다. 첫 설치에는 20분 정도 걸릴 수 있습니다. 로그인 정보와 AI 키는 암호화되지 않은 상태로 저장됩니다. Zed의 소스 코드로 빌드했으며 Zed와 제휴 관계가 없습니다.",
        task: "스크린샷 테스트가 찾은 변화 보기",
        workflow:
          "Playwright와 저장된 기준 스크린샷이 있는 프로젝트에서 테스트 옆의 삼각형을 클릭하세요. 페이지가 바뀌었다면 실패한 줄 아래에 그림이 나타납니다. 드래그해서 비교하거나 바뀐 픽셀만 표시하세요. 페이지를 고치고 테스트를 다시 실행하면 그림이 사라집니다.",
        beforeAlt:
          "Zed의 테스트 파일에서 실패한 줄 아래에 조명 가게 그림이 보입니다. 예상 쪽에는 Buy now 버튼이 있고 실제 쪽에는 없습니다.",
        alt: "같은 테스트에서 바뀐 픽셀만 표시했습니다. 사라진 Buy now 버튼의 모양이 빨간색으로 두드러집니다.",
        clipNote: "영상은 빠르게 재생됩니다.",
      },
      "ghostty-tag-agent": {
        requires:
          "Apple Silicon Mac 전용입니다. Metal 툴체인이 포함된 Xcode 26, Zig 0.17.0, gettext, Node.js 22.18 이상, 3GB의 여유 공간과 로그인된 Claude Code 또는 Codex가 필요합니다.",
        task: "제안된 명령어 바꾸기",
        workflow:
          "빈 프롬프트에 @claude 또는 @codex를 입력하고 오류에 관해 물어보세요. 에이전트가 오류를 설명하고 프롬프트에 명령어 하나를 입력합니다. 바꾸고 싶으면 Command-R을 누르고 요청하세요. Return 키를 누르기 전에는 아무것도 실행되지 않습니다.",
        alt: "터미널에 포트 3000이 예약되어 있다는 오류가 보입니다. Claude가 프롬프트에 PORT=3001 npm run dev를 입력했고 그 아래에 짧은 설명이 있습니다.",
      },
      "ghostty-toggle-tabs": {
        task: "마지막으로 사용한 터미널 탭으로 돌아가기",
        workflow:
          "Agent-Native를 열고 macOS 손쉬운 사용 접근을 켠 뒤 Ghostty 창 하나에서 두 탭을 방문합니다. ⌘B를 누르면 로그 스트림이 실행 중이어도 이전 탭으로 돌아갑니다. 다시 누르면 셸로 돌아갑니다. ⌘9는 가장 오른쪽 탭을 계속 선택합니다.",
        alt: "2번 탭의 로그를 열어 둔 채 9번 탭의 셸로 돌아온 상태.",
        beforeAlt:
          "한 Ghostty 창의 2번 탭에 실시간 로그가 표시되고 9번 탭에는 셸이 열려 있습니다.",
        link: "마지막 사용 탭 단축키를 요청한 Ghostty 요청",
      },
      "opendaw-strip-silence": {
        task: "보컬 구절 사이 무음 제거하기",
        workflow:
          "오디오 영역을 마우스 오른쪽 버튼으로 클릭하고 Strip silence를 선택합니다. 편집을 적용하기 전에 음영 처리된 간격을 확인합니다. Threshold를 낮추면 작은 발음을 유지하고 Min gap을 높이면 짧은 숨을 보존하고 Fade를 조정하면 절단을 부드럽게 할 수 있습니다. 남은 구절은 다른 트랙과 시간 관계가 맞습니다.",
        detailAlt:
          "임계값과 간격과 페이드 제어와 나란히 여섯 구절로 나뉜 보컬 파형.",
        alt: "openDAW에서 화음, 전자 피아노, 베이스, 드럼 트랙은 끊김 없이 이어지고 그 위에 메인 보컬 클립 6개가 따로 놓여 있습니다.",
        link: "녹음 클립에서 휴지를 잘라내는 방법을 이야기하는 Ableton 사용자",
      },
      "openpencil-merge-shades": {
        task: "선택한 도형의 비슷한 색상 통일하기",
        workflow:
          "도형을 선택하고 Edit → Merge shades를 선택합니다. OpenPencil이 표시되는 단색 채우기와 윤곽선을 비교한 뒤 각 그룹에서 가장 자주 등장하는 색상을 사용합니다. 미세한 차이가 의도적이었다면 한 단계로 병합을 되돌릴 수 있습니다.",
        detailAlt:
          "OpenPencil에서 선택한 Harbor blue 견본 세 개가 하나의 2563EB 채우기로 통일되었습니다.",
        alt: "OpenPencil에서 선택한 아이콘 6개의 배경이 모두 같은 회색(#404040)으로 채워졌습니다.",
        link: "비슷한 색상 정리에 대한 Figma 논의",
      },
      "openpencil-remap-fonts": {
        task: "글꼴 교체하고 없는 굵기 매핑하기",
        workflow:
          "Text → Remap fonts를 선택하고 범위를 선택 영역이나 전체 페이지로 설정합니다. 새 서체를 선택한 뒤 굵기 매핑을 확인합니다. Semibold가 없으면 해당 행에 Medium을 시도하고 제목에는 Bold를 유지합니다. 적용 전에 영향을 받는 레이어 수를 검토합니다.",
        alt: "열두 개 레이어에 걸쳐 Semibold를 Medium에 매핑한 Inter에서 IBM Plex Sans로의 글꼴 매핑.",
        link: "디자인 전체에서 글꼴을 교체하는 방법을 이야기하는 Figma 사용자",
      },
      "openpencil-simulate-colorblindness": {
        task: "다른 색각으로 디자인 미리보기",
        workflow:
          "View → Color vision → Deuteranopia를 선택하고 디자인에서 색상으로만 구분되는 부분을 살펴봅니다. 빨간색과 녹색은 비슷한 올리브색과 갈색 계열로 보일 수 있습니다. Protanopia와 Tritanopia도 시도한 뒤 Normal을 선택해 원래 색상으로 되돌립니다. 미리보기는 문서의 채우기와 윤곽선을 그대로 둡니다.",
        alt: "녹색맹을 시뮬레이션하면 월별 주문을 나타내는 두 선이 거의 같은 색으로 보입니다.",
        beforeAlt:
          "빨간색과 녹색 시리즈가 있는 월간 주문 차트 옆 Color vision 메뉴.",
        link: "디자인 작업의 색각 미리보기에 대한 논의",
      },
      "vscode-agent-workbench": {
        intro:
          "코드 옆에 채팅을 두고 에이전트 세션은 별도 창에서 살펴보세요. 이 디자인은 어두운 테마용입니다. 밝은 테마와 고대비 테마에서는 VS Code의 기본 디자인이 표시됩니다.",
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git, 12GB의 여유 공간이 필요합니다. 채팅하려면 사용할 에이전트를 직접 준비해야 하며, 대부분 로그인이 필요합니다. Start Over를 사용하거나 이전 메시지를 편집하기 전에 작업 내용을 커밋하세요. VS Code가 에이전트의 파일 변경 사항을 되돌리면서 그 후 같은 파일에서 직접 변경한 내용까지 없앨 수 있습니다. 업데이트하려면 My Code를 종료하고 npx an-mod@latest remove vscode-agent-workbench --repo vscode 명령을 실행한 다음 설치 명령을 다시 실행하세요.",
        task: "읽고 있는 코드에 관해 질문하기",
        workflow:
          "Command-I를 눌러 채팅을 여세요. 코드를 선택하고 Command-L을 누르면 채팅에 첨부됩니다. Command-E를 누르면 편집기와 Agents 창 사이를 전환합니다. 화면에 보이는 프로젝트는 가상의 예시입니다.",
        alt: "어둡고 간결한 레이아웃의 편집기에 tide-clock이라는 가상의 프로젝트가 열려 있습니다. 왼쪽에 파일 목록, 가운데에 tide.ts, 오른쪽에 빈 채팅이 있습니다.",
      },
      "vscode-code-move": {
        intro:
          "다른 파일로 옮긴 코드는 큰 삭제와 큰 추가처럼 보입니다. 새 자리로 미끄러지듯 이동하는 모습을 본 다음 남은 부분을 읽으세요.",
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git, 12GB의 여유 공간이 필요합니다. 첫 설치에는 약 5분이 걸립니다.",
        task: "다른 파일로 옮겨진 코드 검토하기",
        workflow:
          "여러 파일이 있는 변경 내용을 열고 Option-F7을 누르세요. 옮겨진 줄은 두 파일에서 각각 한 줄로 접힙니다. 파일 이름을 클릭하면 반대쪽으로 이동합니다. 함께 수정된 줄은 계속 보입니다.",
        alt: "클래스가 별도 파일로 옮겨진 VS Code 비교 화면입니다. 코드 블록이 이전 파일에서 새 파일로 미끄러지듯 이동하고, 어디에서 왔는지 알려 주는 한 줄로 접힙니다. 그런 다음 줄들이 돌아옵니다.",
      },
      "vscode-pr-map": {
        intro:
          "풀 리퀘스트를 열면 변경된 모든 파일이 폴더별 타일로 표시됩니다. 변경이 클수록 타일도 커집니다.",
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git이 필요합니다. 비공개 풀 리퀘스트는 주소로 열 수 없습니다. 이 경우 Mac에서 브랜치를 비교하세요.",
        task: "큰 풀 리퀘스트 한눈에 파악하기",
        workflow:
          "명령 팔레트에서 Pull Request Map: Open Comparison을 선택하고 공개 풀 리퀘스트의 주소를 붙여 넣으세요. 비교 화면을 열어 둔 채 Canvas를 끄고 명령 팔레트에서 Pull Request Map: Toggle Map을 선택하세요. 타일을 클릭하면 변경 내용이 열리고, Option-Command-R을 누르면 파일이 검토됨으로 표시됩니다.",
        alt: "VS Code 풀 리퀘스트에서 변경된 파일 192개가 폴더별로 지도에 놓여 있습니다. throwIfCanceled라는 이름이 선택되어 이를 사용하는 파일만 밝게 남습니다. 그중 하나가 변경 내용으로 열린 뒤 다시 지도로 돌아갑니다.",
      },
      "vscode-peel-stack": {
        intro:
          "쌓인 풀 리퀘스트를 하나의 변경 내용으로 보고, 각각 무엇을 바꿨는지도 따로 살펴보세요.",
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git이 필요합니다. 비공개 풀 리퀘스트는 주소로 열 수 없습니다. 이 경우 Mac에서 브랜치를 비교하세요.",
        task: "서로 이어지는 풀 리퀘스트 검토하기",
        workflow:
          "명령 팔레트에서 Git: Peel the Stack을 선택하고 스택에 속한 공개 풀 리퀘스트의 주소를 붙여 넣으세요. Enter를 누르면 합쳐진 변경 내용이 나타납니다. 번호를 오른쪽으로 당긴 뒤 아래로 드래그하면 풀 리퀘스트를 하나씩 볼 수 있습니다.",
        alt: "PyTorch 풀 리퀘스트 21개의 목록이 하나의 합쳐진 변경 내용으로 접힙니다. 포인터가 첫 번호를 꺼내 아래로 움직이면 풀 리퀘스트가 하나씩 표시됩니다. 그런 다음 목록이 다시 열립니다.",
      },
      "vscode-canvas": {
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git, 12GB의 여유 공간이 필요합니다. 첫 설치에는 약 5분이 걸립니다.",
        task: "연결선을 따라 가져온 파일 찾기",
        workflow:
          "View → Appearance → Toggle Canvas를 선택하세요. 선을 따라 가져온 파일로 이동해 카드에서 편집하세요. 다시 Toggle Canvas를 선택하면 탭으로 돌아갑니다.",
        alt: "VS Code에서 등대 포스터 세 장과 코드 파일 세 개가 하나의 캔버스에 놓여 있습니다. index.html과 이 파일이 불러오는 두 파일이 선으로 연결되어 있습니다. 화면이 Heceta Head 포스터로 확대되었다가 다시 축소됩니다.",
      },
      "openpencil-spacing-guides": {
        task: "한 줄로 놓인 도형 사이의 간격 측정하기",
        workflow:
          "도형을 함께 선택하고 View → Compare gaps를 선택하거나 Alt+Shift+R을 누릅니다. 인접한 도형 사이 픽셀 거리를 읽습니다. 같은 간격의 라벨은 회색이고 다른 간격의 라벨은 빨간색입니다. 옮기기 전에 어떤 도형이 어긋났는지 확인합니다.",
        alt: "한 줄로 선택된 색깔 있는 정사각형 네 개. 24픽셀 간격 두 곳에는 회색 라벨, 40픽셀 간격에는 빨간색 라벨이 있습니다.",
      },
      "openpencil-stress-test-text": {
        task: "번역된 레이아웃에서 넘치는 텍스트 찾기",
        workflow:
          "프레임 하나를 선택하고 Alt+Shift+T를 누릅니다. OpenPencil이 오른쪽에 악센트가 있고 더 긴 임시 복사본을 배치합니다. 체험 버튼을 확인한 뒤 기능 목록에서 추가 줄을 찾습니다. 더 긴 라벨이 확장을 시뮬레이션하므로 번역이 도착하기 전에 레이아웃을 테스트할 수 있습니다.",
        alt: "오른쪽 가장자리에서 잘린 더 긴 체험 라벨을 보여주는 구독 카드 두 버전.",
        link: "더 긴 번역을 디자인에서 테스트하는 방법을 이야기하는 팀",
      },
      "openslide-print-handouts": {
        task: "페이지당 슬라이드 세 장과 메모를 인쇄하기",
        workflow:
          "Download를 열고 Print handouts를 선택합니다. 각 A4 페이지에 슬라이드 썸네일 세 장과 슬라이드당 줄 여덟 개가 짝을 이룹니다. 먼저 PDF로 저장해 작은 차트 라벨을 확인한 뒤 방에 배포할 인쇄본을 만듭니다. 짧은 마지막 페이지도 같은 필기 공간을 유지합니다.",
        detailAlt:
          "Open Slide에서 Papercut Zine Fest 2027 슬라이드 위로 내보내기 메뉴가 열리고 Print handouts 항목이 강조되어 있습니다.",
        alt: "왼쪽에 슬라이드 썸네일과 오른쪽에 필기 공간이 있는 배포 자료 페이지 두 장.",
        link: "필기 공간을 남기는 방법에 대해 이야기하는 PowerPoint 사용자",
      },
      "pdfcraft-find-duplicates": {
        task: "중복 페이지 확인",
        workflow:
          "Edit → Pages → Find duplicate pages를 선택하세요. 삭제하기 전에 결과를 검토하고 남길 페이지의 선택을 해제하세요.",
        alt: "바위 해안 사진이 있는 여행 안내서.",
      },
      "photocraft-layer-names": {
        task: "여러 레이어 이름 바꾸기",
        workflow:
          "레이어를 선택하고 Layer → Find and Replace Layer Names를 여세요. 바꿀 내용을 비우면 검색어가 삭제됩니다.",
        alt: "Spring으로 시작하는 이름 다섯 개와 해안 포스터.",
      },
      "openpencil-copy-all-text": {
        task: "검토할 문구 모으기",
        workflow:
          "선택 영역을 우클릭하고 Copy/Paste as → Copy all text를 선택하세요.",
        alt: "출발 시각과 예약 버튼이 있는 여객선 카드.",
      },
      "pdfcraft-find-blanks": {
        task: "양면 PDF 스캔에서 빈 뒷면 찾기",
        workflow:
          "Edit → Pages → Find blank pages를 선택합니다. PDFCraft가 스캔을 로컬에서 확인하고 빈 페이지로 보이는 것을 선택합니다. 선택된 썸네일에서 희미한 서명이나 연필 자국이나 짧은 마지막 단락이 있는지 살펴봅니다. 유지할 페이지는 선택 해제한 뒤 나머지를 함께 삭제합니다.",
        detailAlt: "PDF 페이지 썸네일 메뉴의 Find blank pages 명령.",
        alt: "PDFCraft에 구매 주문서 예시와 빈 스캔 페이지가 나란히 보이고, 썸네일 패널에서 2, 4, 6페이지가 선택되어 있습니다.",
        link: "스캔의 빈 페이지를 다루는 방법을 이야기하는 Acrobat 사용자",
      },
      "photocraft-separate-texture": {
        task: "주파수 분리로 질감과 톤 분리하기",
        workflow:
          "8-bit RGB 사진에서 보이는 픽셀 레이어를 선택하고 Image → Separate texture를 선택합니다. Tone 미리보기에서 미세한 디테일이 사라지고 큰 경계는 선명하게 남을 때까지 Radius를 높입니다. Texture로 전환해 디테일을 확인한 뒤 적용하고 두 레이어를 독립적으로 수정합니다.",
        detailAlt:
          "PhotoCraft에 감귤류 사진이 보이고 원본 배경 위의 Frequency Separation 그룹에 Texture와 Tone 레이어가 있습니다.",
        alt: "Tone 미리보기와 세 픽셀 분리 반경이 있는 오렌지 껍질 근접 촬영.",
        link: "Photoshop에서 주파수 분리를 논의하는 리터처",
      },
      "excalidraw-tidy-diagram": {
        task: "복잡하게 얽힌 순서도 정리하기",
        workflow:
          "도형과 화살표를 선택한 다음 도형을 마우스 오른쪽 버튼으로 클릭하고 Tidy diagram을 선택하세요. 화살표 연결을 유지하면서 두 갈래가 나란히 정렬됩니다. 잠긴 도형은 그대로 있습니다. 실행 취소로 원래 배치를 복원할 수 있습니다.",
        beforeAlt:
          "사진 업로드 다이어그램에서 상자를 잇는 화살표가 서로 교차하고 일부는 다른 상자 뒤로 지나갑니다.",
        alt: "같은 다이어그램이 네 줄로 정리되어 있고 화살표가 교차하지 않고 위에서 아래로 이어집니다.",
      },
      "svgedit-merge-shades": {
        task: "SVG에서 거의 같은 채우기 색상 통합하기",
        workflow:
          "SVG-Edit 메뉴에서 Merge shades를 선택하세요. 미리 보기에서 따로 유지하려는 단색 채우기의 체크를 해제하세요. Merge를 눌러 선택한 그룹을 적용하거나 Esc로 취소하세요. 실행 취소 한 번으로 모든 색상이 복원됩니다.",
        alt: "SVG-Edit의 Merge shades 대화 상자에 비슷한 파란색 세 가지로 된 도형 다섯 개가 묶여 있습니다.",
      },
      "squoosh-limit-size": {
        task: "파일 크기 제한에 맞게 JPEG 압축하기",
        workflow:
          "MozJPEG를 선택하고 Limit size에 50 KB를 입력한 뒤 Fit을 클릭하세요. 구분선을 꽃잎 위로 드래그해 세부 묘사를 확인하세요. 품질을 최저로 낮춰도 한도를 초과하면 이미지 크기를 줄이고 다시 시도하세요.",
        alt: "Squoosh의 레서판다 사진 위에 있는 구분선과 Limit size 입력란.",
      },
      "univer-compare-sheets": {
        task: "스프레드시트 두 버전 비교하기",
        workflow:
          "원본 시트 탭을 마우스 오른쪽 버튼으로 클릭하고 Compare sheets를 선택한 뒤 수정된 시트를 선택합니다. 제품 코드 같은 안정적인 식별자로 행을 짝짓습니다. 비교 시트에서 변경된 가격과 추가되거나 제거된 항목을 따로 확인하면 재정렬된 견적도 검토하기 쉽습니다.",
        alt: "이전 가격과 새 가격과 차이와 색상으로 구분된 추가 행과 제거 행을 보여주는 비교 시트.",
        link: "수정된 견적을 비교하는 Excel 사용자",
      },
      "univer-formula-auditor": {
        task: "수식을 입력값까지 거슬러 추적하기",
        workflow:
          "합계를 선택하고 Formulas → Audit formulas를 선택합니다. 사이드바의 중간값을 읽어 처음 예상과 다른 결과를 찾습니다. Precedents를 따라 수식에 연결되는 셀을 보고 Dependents에서 수정이 영향을 줄 다른 합계도 확인합니다.",
        detailAlt:
          "Univer에서 F9의 예비비 수식이 프로젝트별 소계와 7.5% 비율을 참조하는 모습이 보이고, F9을 참조하는 총예산 셀이 강조되어 있습니다.",
        alt: "수식과 결과 옆에서 계산에 쓰인 셀이 강조된 판매 예측.",
      },
      "univer-match-names": {
        task: "두 목록에서 회사명 맞추기",
        workflow:
          "첫 목록을 선택하고 마우스 오른쪽 버튼으로 Match names를 선택합니다. 두 번째 범위를 선택하고 첫 행에 제목이 있는지 확인합니다. 결과에 의존하기 전에 불확실한 쌍을 검토합니다. 철자 차이가 같은 회사를 가리킬 수도 있지만 비슷한 이름이 별도 계정일 수도 있습니다.",
        alt: "새 시트에서 일치하는 이름, 검토할 후보, 일치하지 않는 이름을 구분합니다.",
        beforeAlt:
          "일치 점수와 검토가 필요한 쌍 수가 옆에 있는 청구와 CRM 계정.",
        link: "일관되지 않은 이름을 맞추는 것에 대한 Excel 논의",
      },
      "univer-split-rows": {
        task: "셀 하나의 목록을 별도 행으로 나누기",
        workflow:
          "게스트 목록 열을 선택하고 마우스 오른쪽 버튼으로 Split rows를 선택합니다. 쉼표와 세미콜론과 줄 바꿈이 이름을 분리합니다. Lee, Kim 같은 이름은 큰따옴표로 감싸면 함께 유지됩니다. 새 시트는 게스트마다 행사와 시간과 장소를 반복합니다.",
        alt: "이름 옆에 행사 날짜와 시간과 장소가 반복되는 게스트 한 명당 한 행.",
        link: "참석자 목록을 행으로 바꾸는 Excel 사용자",
      },
      "univer-unpivot-columns": {
        task: "월별 열을 행으로 Unpivot하기",
        workflow:
          "표를 선택하고 상황에 맞는 메뉴에서 Unpivot columns를 선택합니다. Item을 식별자로 유지하고 실시간 미리보기를 확인한 다음 Create sheet를 클릭합니다. 이제 새 시트에서 각 월이 Item, Date, Value가 있는 한 행이 되고 원본은 그대로 유지됩니다.",
        alt: "새 시트에는 품목별로 매월 한 행씩 Item, Date, Value 열과 함께 표시됩니다.",
        beforeAlt: "미리보기가 있는 Unpivot columns 패널 옆 월별 열.",
        link: "월간 보고서를 행으로 바꾸는 것에 대한 Excel 논의",
      },
      "zed-compare-syntax": {
        task: "서식 노이즈 없이 코드 차이 읽기",
        workflow:
          "로컬 편집이 있는 파일을 열고 Zed의 작업 실행기에서 Compare syntax를 실행하거나 ⌥⇧⌘D를 누릅니다. Git HEAD와 비교해 변경 사항을 검토합니다. 포매터가 파일 전체를 재배치해도 변경된 계산이 눈에 띕니다. 설치되어 있으면 이 작업은 Difftastic을 사용합니다.",
        detailAlt:
          "Zed에서 서식이 바뀐 57줄을 제외하니 pricing.ts의 구문에는 변경 사항이 없다고 표시됩니다.",
        alt: "Zed가 ferry-a.ts에서 North가 South로 바뀐 부분을 강조합니다. 출발 시각은 그대로입니다.",
        link: "Difftastic 지원을 요청하는 Zed 사용자",
      },
      "zed-open-workspace": {
        task: "VS Code 워크스페이스를 Zed에서 열기",
        workflow:
          "Zed 작업 실행기에서 Open workspace를 실행하거나 ⌥⇧⌘O를 누릅니다. .code-workspace 파일을 선택하면 로컬 폴더가 한 창에 열립니다. 사이드바에서 각 프로젝트 루트를 펼쳐 API와 공유 라이브러리와 웹 클라이언트가 모두 있는지 확인합니다.",
        alt: "TypeScript 편집기 옆에 여러 로컬 폴더가 열린 Zed 프로젝트 트리.",
        link: ".code-workspace 지원을 요청한 Zed 요청",
      },
      "rscode-pr-map": {
        task: "풀 리퀘스트나 브랜치를 시각적 맵으로 리뷰하기",
        workflow:
          "RSCode에서 신뢰할 수 있는 프로젝트를 여세요. ⌃⌘M을 누르거나 Pull Request Map: Open Comparison을 실행해 로컬 Git 범위, 작업 트리 변경 사항 또는 공개 GitHub PR URL을 선택하세요. 타일을 클릭하면 RSCode 네이티브 diff가 열리고 ⌥⌘R로 리뷰 완료 표시를 할 수 있습니다.",
        alt: "RSCode의 Pull Request 맵. 변경된 TypeScript 파일들이 폴더별 트리맵 타일과 로컬 메모로 표시됨.",
        detailAlt:
          "RSCode 라이트 테마에서 폴더 타일과 오른쪽 파일 인스펙터를 보여주는 Pull Request 맵.",
      },
      "rscode-peel-stack": {
        task: "커밋 또는 브랜치 스택을 레이어별로 확인하기",
        workflow:
          "RSCode에서 신뢰할 수 있는 프로젝트를 여세요. ⌃⌘K를 누르거나 Peel the Stack: Open Stack을 실행해 커밋 범위나 브랜치 목록을 선택하세요. All에서 전체 diff를 보고 위/아래 화살표로 개별 레이어를 바로 전환할 수 있습니다.",
        alt: "RSCode의 스택 레이어 보기. 왼쪽 번호 스트립에서 레이어 2가 선택되고 invoice.ts에 레이어 3 재편집 배지가 표시됨.",
        detailAlt:
          "RSCode 라이트 테마의 스택 레이어 보기. 왼쪽에 번호 레이어, 오른쪽에 인라인 diff 미리보기가 표시됨.",
      },
      "zen-snooze-tabs": {
        task: "브라우저 탭을 내일로 되돌리기",
        workflow:
          "다시 방문할 페이지에서 Snooze tabs를 엽니다. Tomorrow 9 AM을 선택하거나 사용자 지정 시간을 설정합니다. 탭은 기한이 될 때까지 워크스페이스에서 떠납니다. 더 빨리 필요하면 스누즈 목록에서 페이지를 찾아 Wake now를 선택합니다.",
        alt: "내일과 다음 주와 사용자 지정 시간 선택지와 Wake now 동작이 있는 여행 기사.",
        link: "탭 스누즈에 대한 Zen 사용자의 방식",
      },
      "vscode-live-component": {
        intro:
          "React 컴포넌트를 해당 코드 줄 바로 아래에서 확인하세요. 숫자를 드래그하면 실시간으로 바뀝니다.",
        requires:
          "Mac 전용입니다. Xcode Command Line Tools, Node.js 22.18 이상, Git, 12GB의 여유 공간이 필요합니다. 첫 설치에는 약 5분이 걸립니다. Vite를 사용하는 React 프로젝트에서 작동합니다.",
        task: "JSX 태그 안에서 값 조정하기",
        workflow:
          "신뢰할 수 있는 Vite 프로젝트에서 컴포넌트 서버를 시작하세요. JSX 태그 안에 커서를 놓고 Toggle Live Component를 선택하세요. Command를 누른 채 숫자를 좌우로 드래그하세요. 실행 취소를 한 번 하면 드래그 전 값으로 돌아갑니다.",
        beforeAlt: "편집기에서 숫자가 들어 있는 JSX 태그가 보입니다.",
        alt: "태그 바로 아래에 React 컴포넌트가 렌더링됩니다.",
      },
      "code-server-vertical-tabs": {
        task: "수직 탭 목록에서 열린 편집기 찾기",
        workflow:
          "사이드바의 Tabs 보기를 열고 Filter open tabs에 .test처럼 파일 이름 일부를 입력합니다. 목록에는 cart.test.ts와 tax.test.ts처럼 일치하는 파일만 남습니다. 항목을 선택하면 해당 파일로 전환됩니다.",
        detailAlt:
          "세로형 Tabs 사이드바에 파일 6개가 편집기 창별로 묶여 있고, orbit.ts와 planets.ts가 나란히 열려 있습니다.",
        alt: "활성 파일 옆에 열린 TypeScript 파일의 수직 목록이 있으며, cart.test.ts와 tax.test.ts만 보이도록 필터링되어 있습니다.",
      },
      "excalidraw-export-grid": {
        task: "격자를 포함해 그림 내보내기",
        workflow:
          "Export image에서 Include grid를 켜세요. 미리 보기에서 격자선을 기준으로 도형을 확인하고 PNG 또는 SVG로 저장하세요. PNG를 문서에 바로 복사할 수도 있습니다. 배경과 다크 모드는 격자와 별도로 설정할 수 있습니다.",
        alt: "격자가 켜진 Excalidraw 내보내기 미리 보기에 표시된 둥근 직사각형과 타원.",
        link: "Excalidraw 사용자가 격자 내보내기를 원하는 이유",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "순서도와 네트워크 도형 라이브러리",
          "1": "도형을 옮기면 따라오는 연결선",
          "2": "다이어그램 하나에 여러 페이지",
          "3": "Visio(.vsdx) 가져오기",
          "4": "PNG, SVG, PDF로 내보내기",
        },
      },
      handy: {
        overview:
          "단축키를 누르고 말하면 Handy가 입력 중인 위치에 말한 내용을 붙여넣습니다. 음성 모델은 컴퓨터에서 실행됩니다.\n\nGet을 누르면 Apple silicon Mac에 Handy가 설치됩니다. Handy는 마이크와 손쉬운 사용 권한을 요청하고, 첫 받아쓰기 전에 선택한 음성 모델을 내려받습니다.\n\n음성 스니펫과 말로 하는 서식은 Handy 기록에서 붙여넣은 텍스트의 사본에서 작동합니다. 스니펫은 저장한 문구를 펼칩니다. 서식은 “new line”과 “new paragraph”를 줄 바꿈으로 바꿉니다. 둘 다 받아쓰는 동안 Handy가 입력하는 내용은 바꾸지 않습니다.",
        features: {
          "0": "입력 중인 앱에 받아쓰기",
          "1": "로컬 음성 모델 선택",
          "2": "기록에서 최근 전사문 복사",
        },
      },
      openwhispr: {
        overview:
          "글을 쓰는 앱에 바로 음성으로 입력하거나 녹음을 텍스트로 바꿀 수 있습니다. 오디오를 컴퓨터 밖으로 보내지 않으려면 로컬 음성 인식 모델을 선택하세요. 클라우드 서비스에 연결할 수도 있습니다.\n\nApple Silicon이 탑재된 Mac에서 ‘Get’을 누르면 OpenWhispr가 설치됩니다. 동영상은 Linux 버전의 화면입니다.\n\nRibbon으로 10.7초짜리 녹음을 텍스트로 변환해 보니 내보낸 SRT 자막은 처음 3초에만 표시됐습니다.",
        features: {
          "0": "메모에 음성으로 입력하기",
          "1": "오디오 파일 가져오기",
          "2": "텍스트와 SRT 자막 내보내기",
        },
      },
      yogurt: {
        overview:
          "Yogurt는 회의에 봇을 참여시키지 않고 통화를 텍스트로 변환해 요약 초안을 만듭니다. 공유하기 전에 녹취록에서 이름과 기한을 확인하세요.\n\nmacOS 14.4 이상을 실행하는 Apple Silicon Mac에 설치할 수 있습니다. 처음 실행하면 수 GB 분량의 모델을 다운로드합니다. 화면은 Linux 버전입니다.",
        features: {
          "0": "Granola에서 노트 가져오기",
          "1": "회의 녹취록 검색하기",
          "2": "다음 할 일 확인하기",
        },
      },
      meetily: {
        overview:
          "Meetily Community는 Apple silicon Mac이 필요합니다. Get을 클릭하면 Desktop은 Zackriya Solutions에서 앱(48.1 MB)을 다운로드하고 Hugging Face에서 모델 파일 5개(총 3.41 GB)를 다운로드하기 전에 확인합니다. Parakeet는 녹음을 텍스트로 변환하고 Qwen은 Mac에서 요약을 만듭니다.\n\nDownloads나 Desktop에 있는 녹음은 먼저 Meetily를 열어 주세요. Agent-Native에서 “Copy recording to Meetily”를 선택한 다음, 복사본을 Meetily로 가져오세요.\n\n메모를 공유하기 전에 텍스트와 대조하여 이름과 마감일을 확인하세요. 사진은 Linux 버전을 보여줍니다.",
        features: {
          "0": "녹음된 회의를 텍스트로 변환하기",
          "1": "텍스트 검색하기",
          "2": "통화를 로컬에서 요약하기",
        },
      },
      hex: {
        overview:
          "macOS 15 이상을 실행하는 Apple silicon Mac에서 메시지나 초안을 받아쓰세요.\n\n저희 Mac에서는 Hex를 처음 열었을 때 음성 모델 파일 약 733 MB를 자동으로 다운로드했습니다. 49.8 MB 앱은 별도입니다. 모델이 준비되면 오프라인으로 받아쓸 수 있습니다.",
        features: {
          "0": "받아쓴 텍스트를 커서 위치에 붙여넣기",
          "1": "군더더기 단어 제거",
          "2": "어휘에 이름 추가",
        },
      },
      opendesign: {
        overview:
          "로컬 버전의 OpenDesign에서 프로토타입을 검토하고 각 요소에 질문을 남길 수 있습니다.",
        features: {
          "0": "코드 검사",
          "1": "요소에 댓글 고정",
          "2": "디자인 템플릿 탐색",
        },
      },
      pireel: {
        overview:
          "타임라인에서 클립을 자르고 정렬한 뒤 첫 번째 동영상 클립에 자막을 직접 추가하고 MP4로 내보내세요. 이 버전에는 클라우드 AI와 자동 받아쓰기가 없습니다.",
        features: {
          "0": "동영상 클립 가져오기",
          "1": "자막 텍스트 편집",
          "2": "MP4로 내보내기",
        },
      },
      presenton: {
        overview:
          "로컬 버전의 Presenton에서 직접 슬라이드를 만들거나 사용자가 설정한 모델로 생성할 수 있습니다.",
        features: {
          "0": "슬라이드 텍스트 편집",
          "1": "레이아웃 변경",
          "2": "개요 검토",
        },
      },
      lightcraft: {
        overview:
          "LightCraft는 원본을 바꾸지 않고 촬영한 사진을 정리하고 편집할 수 있는 무료 오픈 소스 Lightroom 대안입니다. 두 사진을 함께 확대하거나 선택 사항인 ‘깜박임 비교’ 모드로 번갈아 보면서 어느 쪽이 더 선명한지 확인하세요. 고른 사진은 파일 이름이 있는 PDF 밀착 인화지로 저장해 바로 인쇄할 수 있습니다.\n\nLightroom Classic 카탈로그를 가져오려면 Mac 앱을 사용하세요. 스마트 컬렉션은 일반 앨범으로 바뀝니다.",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "피사체 오려내기",
      "lightcraft-darkroom": "Darkroom 테마",
      "figcraft-pdf-page-order": "PDF 페이지 순서",
      "thread-notifications": "스레드별 알림",
      "thread-compaction": "스레드 압축 모드",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "실시간 활동",
      "j3-code": "J3 Code",
      "workspace-panel": "워크스페이스 패널",
      "image-switcher": "이미지 전환기",
      "excalidraw-run-diagram": "다이어그램 실행",
      "drawdb-copy-join": "JOIN 복사",
      "drawdb-find-unindexed-keys": "인덱스 없는 키 찾기",
      "actual-budget-check-balances": "잔액 확인",
      "actual-budget-find-repeats": "중복 의심 거래 찾기",
      "stackedit-paste-table": "표 붙여넣기",
      "stackedit-check-anchors": "앵커 확인",
      "mermaid-rename-node": "이름 변경 미리 보기",
      "mermaid-number-edges": "간선 번호 표시",
      "plannotator-check-overlaps": "겹침 확인",
      "plannotator-check-anchors": "앵커 확인",
      "open-webui-compare-answers": "답변 비교",
      "open-webui-collect-code": "코드 모으기",
      "svgedit-select-matching-paint": "일치하는 색상 선택",
      "svgedit-merge-shades": "비슷한 색상 병합",
      "graphviz-trace-branch": "분기 추적",
      "graphviz-shortest-route": "최단 경로",
      "jsoncrack-create-patch": "패치 만들기",
      "jsoncrack-find-outliers": "이상치 찾기",
      "dbeaver-compare-results": "결과 비교",
      "figcraft-check-tap-zones": "터치 영역 확인",
      "openpencil-preview-breakpoints": "중단점 미리보기",
      "openslide-speaker-teleprompter": "발표자용 프롬프터",
      "hyperframes-zoom-clicks": "클릭 위치 확대",
      "pdfcraft-interleave-scans": "스캔 교차 병합",
      "pdfcraft-split-spreads": "펼침면 분할",
      "jspaint-mirror-brush": "미러 브러시",
      "jspaint-tile-preview": "타일 미리보기",
      "deckcraft-estimate-pacing": "발표 시간 예상",
      "vscode-code-move": "코드 이동 보기",
      "vscode-canvas": "캔버스",
      "deckcraft-flag-overflow": "넘친 텍스트 표시",
      "wordcraft-find-repeats": "중복 단락 찾기",
      "wordcraft-check-acronyms": "약어 확인",
      "vscode-live-component": "실시간 컴포넌트",
      "vscode-agent-workbench": "에이전트 작업 공간",
      "vscode-pr-map": "풀 리퀘스트 지도",
      "vscode-peel-stack": "스택 펼치기",
      "designcraft-size-cover": "표지 크기 계산",
      "designcraft-weigh-copies": "인쇄물 무게 계산",
      "cadcraft-total-paths": "경로 길이 합산",
      "cadcraft-group-circles": "원 그룹화",
      "filmcraft-copy-chapters": "챕터 복사",
      "filmcraft-zoom-clicks": "클릭 위치 확대",
      "zed-test-screenshot": "테스트 아래 스크린샷",
      "ghostty-tag-agent": "에이전트 호출",
      "soundcraft-select-alternates": "한 음씩 건너뛰어 선택",
      "soundcraft-strum-chords": "코드 스트럼",
      "materialcraft-find-dead-ends": "막힌 분기 찾기",
      "materialcraft-trace-impact": "영향 추적",
      "effectcraft-find-gaps": "공백 찾기",
      "effectcraft-find-busy-frames": "겹침 찾기",
      "notecraft-show-backlinks": "백링크 보기",
      "notecraft-find-broken-links": "깨진 링크 찾기",
      "mailcraft-split-inbox": "받은편지함 나누기",
      "mailcraft-check-audience": "수신자 확인",
      "figcraft-explode-layers": "레이어 펼치기",
      "vectorcraft-compare-gaps": "간격 비교",
      "vectorcraft-flag-fractional-edges": "소수 픽셀 가장자리 표시",
      "lightcraft-focus-peaking": "초점 피킹",
      "lightcraft-blink-compare": "깜박임 비교",
      "solidcraft-check-bed-fit": "베드 크기 확인",
      "solidcraft-compare-blanks": "소재 블랭크 비교",
      "texturecraft-check-seams": "이음새 확인",
      "texturecraft-budget-maps": "맵 메모리 예산",
      "photocraft-keep-the-warp": "휨 유지",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "프린지 확인",
      "photocraft-smooth-brush": "부드러운 브러시",
      "posthog-rotate-dashboards": "대시보드 순환 표시",
      "opendesign-comments": "디자인 피드백",
      "opendesign-check-tap-targets": "터치 영역 확인",
      "presenton-comments": "덱 피드백",
      "presenton-flag-overflow": "넘친 텍스트 표시",
      "pireel-import-captions": "자막 가져오기",
      "pireel-correct-all": "찾기 및 바꾸기",
      "musescore-find-parallels": "병행 5도/8도 찾기",
      "musescore-check-page-turns": "페이지 넘김 확인",
      "kdenlive-cut-pauses": "무음 구간 자르기",
      "kdenlive-vertical-copy": "세로 복사본 만들기",
      "audacity-detect-plosives": "파열음 찾기",
      "audacity-tame-sibilance": "치찰음 줄이기",
      "figcraft-classic-tools": "클래식 UI",
      "figcraft-original-tabs": "기존 탭",
      "figcraft-agent-mentions": "에이전트 멘션",
      "figcraft-compare-gaps": "간격 비교",
      "figcraft-export-presets": "내보내기 세트",
      "figcraft-merge-shades": "색조 병합",
      "figcraft-simulate-colorblindness": "색각이상 시뮬레이션",
      "figcraft-stress-test-text": "텍스트 스트레스 테스트",
      "figcraft-swatch-pinning": "색상 견본 고정",
      "openpencil-simulate-colorblindness": "색각이상 시뮬레이션",
      "openpencil-agent-mentions": "에이전트 멘션",
      "openpencil-merge-shades": "색조 병합",
      "openpencil-remap-fonts": "글꼴 재매핑",
      "openpencil-spacing-guides": "간격 비교",
      "openpencil-stress-test-text": "텍스트 스트레스 테스트",
      "openpencil-copy-all-text": "모든 텍스트 복사",
      "openpencil-export-sets": "내보내기 세트",
      "design-check-tap-zones": "터치 영역 확인",
      "design-stress-text": "텍스트 스트레스 테스트",
      "photocraft-history-wipe": "슬라이더로 편집 전후 비교",
      "photocraft-darkroom": "암실 레이아웃",
      "photocraft-agent-mentions": "에이전트 멘션",
      "photocraft-layer-names": "레이어 이름 찾기 및 바꾸기",
      "photocraft-separate-texture": "텍스처 분리",
      "compositor-compare-edits": "편집 내용 비교",
      "immich-library-shortcuts": "라이브러리 단축키",
      "immich-selection-focus": "선택 항목 포커스",
      "immich-thumbnail-privacy": "썸네일 흐리게 처리",
      "immich-compare-details": "세부 정보 비교",
      "immich-rank-sharpness": "선명도 순위",
      "excalidraw-tidy-diagram": "다이어그램 정리",
      "excalidraw-code-window": "코드 창",
      "excalidraw-slides": "프레임 발표",
      "excalidraw-agent-mentions": "에이전트 멘션",
      "excalidraw-export-grid": "그리드 내보내기",
      "excalidraw-highlight-words": "단어 강조",
      "excalidraw-insert-equation": "수식 삽입",
      "excalidraw-paste-table": "표 붙여넣기",
      "excalidraw-select-branch": "브랜치 선택",
      "comfyui-compare-workflows": "워크플로 비교",
      "comfyui-trace-inputs": "입력 추적",
      "squoosh-batch-compression": "여러 이미지 일괄 압축",
      "squoosh-choose-background": "배경 선택",
      "squoosh-crop-freely": "자유롭게 자르기",
      "squoosh-limit-size": "크기 제한",
      "squoosh-presets": "압축 프리셋",
      "simple-sidebar": "심플 사이드바",
      "browser-element-picker": "브라우저 요소 선택기",
      inbox: "받은편지함",
      "last-project": "최근 프로젝트에서 새 채팅",
      "code-server-ask-selection": "선택한 코드에 대해 질문하기",
      "code-server-modern-workbench": "모던 워크벤치",
      "code-server-vertical-tabs": "세로 탭",
      "code-server-route-comments": "댓글 라우팅",
      "zed-agent-tasks": "Zed에서 질문하기",
      "zed-compare-syntax": "구문 비교",
      "zed-open-workspace": "워크스페이스 열기",
      "rscode-pr-map": "Pull Request 맵",
      "rscode-peel-stack": "스택 레이어 보기",
      "zed-cursor-mode": "Cursor 모드",
      "ghostty-assistant-handoff": "어시스턴트 스크롤백 및 화면 전달",
      "ghostty-fix-this-error": "오류 수정",
      "ghostty-natural-language-terminal": "명령어 추천",
      "ghostty-toggle-tabs": "탭 전환",
      "opencode-diff-bookmarks": "Diff 북마크",
      "opencode-review": "진행 상황 검토",
      "openclaw-prompt-preflight": "전송 전 확인",
      "openclaw-session-brief-export": "인계 요약 복사",
      "opendaw-select-alternates": "간격별 노트 선택",
      "opendaw-strip-silence": "무음 구간 제거",
      "helio-arpeggio-patterns": "아르페지오 패턴",
      "helio-custom-scale": "사용자 지정 음계",
      "hyperframes-copy-chapters": "챕터 복사",
      "hyperframes-linked-narration": "내레이션 교체",
      "appflowy-agent-mentions": "에이전트 멘션",
      "appflowy-assistant": "선택한 텍스트에 대해 어시스턴트에게 질문하기",
      "appflowy-export-markdown": "Markdown 내보내기",
      "memos-carry-unfinished": "미완료 항목 이월",
      "memos-split-headings": "제목별 분할",
      "gridcraft-compare-sheets": "시트 비교",
      "gridcraft-unpivot-columns": "열 피벗 해제",
      "univer-match-names": "이름 매칭",
      "univer-agent-mentions": "에이전트 멘션",
      "univer-compare-sheets": "시트 비교",
      "univer-formula-auditor": "수식 검사",
      "univer-split-rows": "행 분할",
      "univer-unpivot-columns": "열 피벗 해제",
      "univer-highlight-duplicates": "중복 항목 강조",
      "univer-quick-pivot": "빠른 피벗",
      "univer-keep-latest": "최신 항목 유지",
      "openslide-agent-mentions": "에이전트 멘션",
      "openslide-loop-slides": "슬라이드 반복 재생",
      "openslide-print-handouts": "유인물 인쇄",
      "openslide-skip-slides": "슬라이드 건너뛰기",
      "openslide-speaker-notes": "슬라이드 타이밍 연습",
      "pdfcraft-agent-mentions": "에이전트 멘션",
      "pdfcraft-compare-ocr": "스캔한 텍스트 비교",
      "pdfcraft-find-blanks": "빈 페이지 찾기",
      "pdfcraft-find-duplicates": "중복 페이지 찾기",
      "dbeaver-assistant": "어시스턴트에게 SQL 질문하기",
      "dbeaver-copy-mermaid": "Mermaid 복사",
      "dbeaver-query-studio": "쿼리 스튜디오",
      "posthog-pin-baseline": "기준선 고정",
      "zen-agent-split-view": "에이전트 분할 보기",
      "zen-ask-my-tabs": "열린 탭 전체에서 질문하기",
      "zen-link-scrolling": "스크롤 연동",
      "zen-smart-history": "과거 방문 기록 찾기",
      "zen-snooze-tabs": "탭 다시 알림",
      "zen-tab-cleanup": "비활성 탭 보관",
      "zen-website-redesign": "사이트 읽기 스타일",
      "brave-ask-my-tabs": "선택한 탭 비교",
      "drawio-loose-connectors": "떨어진 연결선 확인",
      "drawio-compare-revisions": "버전 비교",
      "rustyfiles-compare-folders": "폴더 비교",
      "syncthing-sync-help": "동기화 보고서 복사",
      "syncthing-test-ignores": "무시 규칙 테스트",
      "mail-priority-inbox": "중요 편지함",
      "mail-split-pane": "분할 읽기 창",
      "mail-compose-dock": "도킹된 메일 작성 창",
      "mail-unanswered-questions": "답변되지 않은 질문",
      "clips-copy-chapters": "챕터 복사",
      "clips-loop-selection": "선택 구간 반복",
      "calendar-conflict-preview": "일정 충돌 미리보기",
      "calendar-focus-blocks": "집중 시간 블록",
      "calendar-meeting-briefs": "회의 전 브리핑",
      "super-productivity-freshstart": "기한 지난 작업 일정 재조정",
      "super-productivity-focus3": "오늘의 핵심 작업 3개",
      "super-productivity-quick-capture": "빠른 캡처",
      "lapce-review-changes": "변경 사항 검토",
      "codeedit-review-changes": "변경 사항 검토",
      "mailspring-split-inbox": "분할 받은편지함",
      "chrome-devtools-quick-ports": "빠른 개발 서버 프리셋",
      "chrome-devtools-responsive-bar": "반응형 뷰포트 바",
      "mailspring-check-recipients": "받는 사람 확인",
      "mailspring-palette": "메일 명령",
      "mailspring-smart-followups": "후속 알림",
      "storybook-story-jump": "빠른 스토리 이동",
      "storybook-viewport-bar": "반응형 뷰포트 바",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "보기 → 모양에서 Darkroom을 선택해 플로팅 패널과 얇은 도구 모음을 사용하세요.",
      "figcraft-pdf-page-order":
        "파일 메뉴에서 캔버스의 프레임을 옮기지 않고 PDF 순서를 바꾸세요.",
      "thread-notifications":
        "스레드를 우클릭해 해당 대화만 알림, 소리 또는 무음으로 설정하세요.",
      "thread-compaction":
        "T3 Code 스레드마다 유지할 기록을 정하고 짧은 인계 메모로 루프를 시작하세요.",
      captains:
        "에이전트와 스레드를 사이드바 상단에 모아 둡니다. 제작자 @be_arsh.",
      foyer: "확인이 필요한 작업 모아 보기",
      "foyer-fleet": "캔버스에 대화 배치하기",
      "foyer-activity": "에이전트가 읽고 수정하는 파일 확인하기",
      "j3-code":
        "기본 한 줄 컴팩트 채팅, 글래스 스타일 워크스페이스, / 메뉴 스킬 우선 표시, 확인 후 정리된 채팅 보관 기능을 제공합니다. 워크스페이스 패널과 이미지 전환기가 포함됩니다.",
      "workspace-panel":
        "워크스페이스 세부 정보와 사용량을 접을 수 있는 섹션으로 묶은 J3 스타일의 컴팩트한 오른쪽 사이드 패널입니다. 기본 스레드 세부 정보 컨트롤로 엽니다.",
      "image-switcher":
        "데스크톱용 T3 Code에서 이미지 그룹을 열고 미리보기 아래 이름 버튼으로 바로 이동하세요. 화살표 키도 계속 사용할 수 있습니다.",
      "excalidraw-run-diagram":
        "재생 버튼을 눌러 화살표를 따라 움직이는 빛을 확인하세요.",
      "mailspring-check-recipients":
        "Mailspring이 이미 설치된 경우에 사용할 수 있습니다. 전체 답장인지 확인하고 보내기 전에 받는 사람을 원래 보낸 사람으로만 변경하세요.",
      "mailspring-palette":
        "Mailspring이 이미 설치된 경우에 사용할 수 있습니다. 작업을 입력해 선택한 메시지에 적용하세요.",
      "mailspring-smart-followups":
        "Mailspring이 이미 설치된 경우에 사용할 수 있습니다. 보낸 뒤 답장이 없는 대화를 확인하고 클릭 한 번으로 알림을 미루거나 후속 메일 초안을 작성하세요.",
      "mailspring-split-inbox":
        "Mailspring이 이미 설치된 경우에 사용할 수 있습니다. 개인 대화에 집중하고 뉴스레터는 별도 화면에서 나중에 읽으세요.",
      "drawdb-copy-join": "두 테이블 사이의 가장 짧은 SQL JOIN을 복사하세요.",
      "drawdb-find-unindexed-keys":
        "일치하는 인덱스가 없는 외래 키를 찾으세요.",
      "actual-budget-check-balances":
        "가져오기 전에 YNAB 전체 JSON 내보내기 파일의 계좌 잔액과 거래 합계를 비교하세요.",
      "actual-budget-find-repeats":
        "계좌, 거래처, 날짜, 금액을 기준으로 중복일 수 있는 출금과 입금을 찾아보세요.",
      "stackedit-paste-table":
        "스프레드시트의 셀 범위를 편집기에 붙여넣어 마크다운 표를 만드세요.",
      "stackedit-check-anchors":
        "미리 보기에서 제목 링크를 마우스 오른쪽 버튼으로 클릭해 끊어진 링크를 찾고 해당 마크다운으로 이동하세요.",
      "mermaid-rename-node":
        "노드 ID를 바꾸기 전에 변경될 모든 줄을 확인하세요.",
      "mermaid-number-edges":
        "순서도에서 화살표 옆의 번호를 클릭해 해당 코드 줄로 이동하세요.",
      "plannotator-check-overlaps":
        "피드백을 보내기 전에 같은 단어를 건드리는 수정 사이를 오갑니다.",
      "plannotator-check-anchors":
        "연결되지 않는 링크에서 Markdown의 해당 위치로 이동합니다.",
      "open-webui-compare-answers":
        "같은 질문에 대한 두 답변에서 어떤 단어나 줄이 달라졌는지 확인하세요.",
      "open-webui-collect-code":
        "답변의 모든 코드 블록을 순서대로 하나의 Markdown 파일로 다운로드하세요.",
      "svgedit-select-matching-paint":
        "채우기나 윤곽선 색이 같은, 보이고 잠기지 않은 도형을 선택하세요.",
      "svgedit-merge-shades":
        "비슷한 채우기 색상을 미리 보고 합칠 색상을 선택하세요. 모든 변경 사항을 한 번에 되돌릴 수 있습니다.",
      "graphviz-trace-branch":
        "DOT 소스를 수정하지 않고 선택한 노드에서 도달할 수 없는 노드를 확인하세요.",
      "graphviz-shortest-route":
        "두 노드 사이에서 간선 수가 가장 적은 경로를 확인하세요.",
      "jsoncrack-create-patch":
        "JSON의 두 버전을 비교하고 변경 사항을 패치로 복사하거나 다운로드하세요.",
      "jsoncrack-find-outliers":
        "배열을 마우스 오른쪽 버튼으로 클릭해 키가 누락되었거나 값 타입이 일치하지 않는 객체로 이동합니다. Escape 키로 해제합니다.",
      "dbeaver-compare-results":
        "고유한 열을 기준으로 SQL 결과 두 개를 맞춰 추가, 삭제, 변경된 셀을 찾으세요.",
      "figcraft-check-tap-zones":
        "작은 탭 영역을 찾고, 크기를 키우면 어떤 영역이 겹치는지 확인하세요.",
      "openpencil-preview-breakpoints":
        "자동 레이아웃 프레임 하나를 휴대폰, 태블릿, 데스크톱 너비로 나란히 비교하세요.",
      "openslide-speaker-teleprompter":
        "다음 슬라이드와 경과 시간을 확인하면서 자동으로 스크롤되는 발표자 노트를 읽으세요.",
      "hyperframes-zoom-clicks":
        "녹화의 클릭 기록을 사용해 클릭한 컨트롤을 확대합니다.",
      "pdfcraft-interleave-scans":
        "앞면 묶음과 역순 뒷면 묶음을 올바른 페이지 순서의 PDF 하나로 합칩니다.",
      "pdfcraft-split-spreads":
        "이미지 하나에 책 두 페이지가 담긴 스캔을 순서대로 읽기 쉬운 개별 페이지로 나눕니다.",
      "jspaint-mirror-brush":
        "가로 또는 세로 브러시 미러링으로 대칭 모양을 한 번의 스트로크로 그립니다.",
      "jspaint-tile-preview":
        "가운데 타일을 그리면서 매끄러운 패턴을 실시간 3x3 그리드로 미리 봅니다.",
      "deckcraft-estimate-pacing":
        "노트를 소리 내어 읽는 시간이 슬라이드에 정해진 시간보다 긴 슬라이드를 찾으세요.",
      "vscode-code-move":
        "옮겨진 코드가 새 파일로 이동하는 모습을 본 다음 남은 부분을 읽으세요.",
      "vscode-canvas":
        "열린 파일을 카드에서 편집하고 가져오기 관계를 연결선으로 확인하세요.",
      "deckcraft-flag-overflow":
        "자동 맞춤 후에도 글자가 테두리를 벗어나는 텍스트 상자로 이동합니다.",
      "wordcraft-find-repeats": "문서에서 내용이 같은 단락 사이를 이동합니다.",
      "wordcraft-check-acronyms":
        "전체 명칭을 설명하기 전에 사용한 약어를 찾습니다.",
      "vscode-live-component":
        "React 코드에서 숫자를 드래그하면 바로 아래에서 컴포넌트가 바뀝니다.",
      "vscode-agent-workbench":
        "코드 옆에 채팅을 두고, 어둡고 간결한 레이아웃 그대로 별도의 Agents 창으로 전환하세요.",
      "vscode-pr-map":
        "풀 리퀘스트의 모든 파일을 타일로 보고 변경 내용을 확대하세요.",
      "vscode-peel-stack":
        "쌓인 풀 리퀘스트를 하나의 변경 내용으로 읽고, 그중 하나를 꺼내 보세요.",
      "designcraft-size-cover":
        "무선 제본 책의 책등 너비, 접는 위치와 표지 전체 크기를 계산합니다.",
      "designcraft-weigh-copies":
        "한 부 또는 전체 인쇄 부수에 쓰이는 종이 무게를 추정합니다.",
      "cadcraft-total-paths":
        "절단 견적용으로 선, 호, 원, 경량 폴리선의 길이를 레이어별로 더합니다. 블록은 제외됩니다.",
      "cadcraft-group-circles":
        "독립된 원을 지름별로 비교하고 레이어별로 중심 좌표를 복사합니다.",
      "filmcraft-copy-chapters":
        "YouTube 동영상용으로 마커에서 챕터 타임스탬프를 복사합니다.",
      "filmcraft-zoom-clicks":
        "기록한 클릭을 동영상 클립에서 편집할 수 있는 줌 키프레임으로 변환하세요.",
      "zed-test-screenshot":
        "실패한 스크린샷을 Playwright 테스트 바로 아래에서 보고 드래그해 비교하세요.",
      "ghostty-tag-agent":
        "터미널 오류를 @claude 또는 @codex에게 물어보고 제안된 명령어를 바꿔 달라고 요청하세요.",
      "soundcraft-select-alternates":
        "음높이별로 MIDI 노트를 하나씩 건너뛰며 선택해 벨로시티를 조절하세요.",
      "soundcraft-strum-chords":
        "MIDI 코드의 음을 낮은 음부터 높은 음으로 또는 그 반대로 한 번에 시차를 두고 연주하세요.",
      "materialcraft-find-dead-ends":
        "어떤 머티리얼 출력에도 연결되지 않는 분기로 이동합니다.",
      "materialcraft-trace-impact":
        "선택한 노드에서 영향을 받는 각 출력까지의 최단 경로를 표시합니다.",
      "effectcraft-find-gaps":
        "작업 영역에서 활성화된 시각 레이어가 없는 공백을 찾으세요.",
      "effectcraft-find-busy-frames":
        "작업 영역에서 시각 레이어가 가장 많이 겹치는 구간으로 이동하세요.",
      "notecraft-show-backlinks":
        "현재 페이지로 연결되는 다른 페이지의 문단으로 이동하세요.",
      "notecraft-find-broken-links":
        "노트북의 현재 검색 범위에서 존재하지 않는 페이지로 연결되는 링크를 찾으세요.",
      "mailcraft-split-inbox":
        "MailCraft의 샘플 받은편지함에서 Direct 및 Lists 탭을 사용해 보세요. Mac에서는 이 모드를 추가하기 전에 MailCraft를 종료하세요. 앱이 다시 빌드됩니다. browser edition에서는 저장된 .eml 및 .mbox 파일을 가져올 수 있지만 여기서 실시간 받은편지함에는 연결할 수 없습니다.",
      "mailcraft-check-audience":
        "전체 회신 시 이전 답장 이후 추가된 수신자를 외부 및 유사 주소 검사와 함께 강조 표시합니다.",
      "figcraft-explode-layers":
        "프레임을 3D로 기울이고 레이어 사이를 벌려 아래에 무엇이 있는지 확인하세요.",
      "vectorcraft-compare-gaps":
        "선택한 도형의 한 줄에서 간격이 고르지 않은 한 곳을 캔버스에 바로 표시합니다.",
      "vectorcraft-flag-fractional-edges":
        "선택한 내보내기 크기에서 가장자리가 픽셀 사이에 걸리는 도형을 찾으세요.",
      "lightcraft-focus-peaking": "선명한 윤곽선을 강조해 초점을 확인하세요.",
      "lightcraft-blink-compare":
        "완전히 같은 이동 위치와 확대 비율로 두 사진을 번갈아 보여 주어 미세한 초점과 노출 차이가 눈에 띄게 합니다.",
      "solidcraft-check-bed-fit":
        "부품이 여섯 가지 방향으로 3D 프린터에 들어가는지 확인하세요.",
      "solidcraft-compare-blanks":
        "직사각형 블록과 둥근 봉에서 깎아내야 할 재료의 양을 비교하세요.",
      "texturecraft-check-seams":
        "텍스처를 반복할 때 이음새가 보일 수 있는 어긋난 가장자리를 찾으세요.",
      "texturecraft-budget-maps":
        "전체 해상도와 절반 해상도에서 텍스처의 예상 그래픽 메모리 사용량을 비교하세요.",
      "photocraft-keep-the-warp":
        "스마트 오브젝트에 Replace Contents를 사용할 때 4 × 2, 2 × 4, 4 × 4 뒤틀기를 유지합니다.",
      "photocraft-turbo":
        "레이어가 있는 PSD 열기, 레이어 합성, PNG 내보내기, 쌍입방 방식의 크기 조절이 빨라집니다.",
      "photocraft-check-fringes":
        "오려낸 이미지 주변의 밝거나 어두운 테두리를 찾고 Select and Mask에서 하나씩 이동하세요.",
      "photocraft-smooth-brush":
        "빠른 브러시 스트로크를 더 둥글게, 울퉁불퉁함을 줄이세요.",
      "posthog-rotate-dashboards":
        "공유 화면에서 번갈아 보여줄 대시보드와 전환 간격을 선택하세요.",
      "opendesign-comments":
        "댓글에서 @Claude를 태그해 디자인을 벗어나지 않고 피드백을 받으세요.",
      "opendesign-check-tap-targets":
        "현재 미리보기 크기에서 작은 버튼과 링크를 찾습니다.",
      "presenton-comments": "@Claude에게 슬라이드 다듬기를 요청합니다.",
      "presenton-flag-overflow": "텍스트가 잘린 슬라이드로 이동합니다.",
      "pireel-import-captions":
        "Import SRT를 클릭하고 .srt 파일을 선택해 편집 가능한 자막을 타임라인에 추가합니다.",
      "pireel-correct-all":
        "자막 시간을 바꾸지 않고 각 자막 안에서 반복되는 텍스트를 바꿉니다.",
      "musescore-find-parallels":
        "두 성부가 동시에 시작하는 단음을 연주하는 곳에서 병행 5도와 병행 8도를 찾으세요.",
      "musescore-check-page-turns":
        "연주자가 악보를 넘길 시간이 부족한 곳을 찾으세요.",
      "kdenlive-cut-pauses":
        "무음 공백을 제거해 더 간결한 타임라인 복사본을 만듭니다.",
      "kdenlive-vertical-copy":
        "가로 프로젝트를 클립별로 계속 조정할 수 있는 9:16 복사본으로 바꿉니다.",
      "audacity-detect-plosives":
        "음성 녹음의 파열음과 퍽 소리에 라벨을 달아 하나씩 고칠 수 있습니다.",
      "audacity-tame-sibilance":
        "음성 녹음의 거슬리는 S, SH 소리를 부드럽게 합니다.",

      "excalidraw-code-window":
        "Excalidraw 스케치의 코드 조각에 구문 강조를 적용하세요.",
      "super-productivity-focus3":
        "Today에서 할 일 세 개에 별표를 표시하면 나머지는 접히고 긴급한 할 일은 계속 보입니다.",
      "squoosh-batch-compression":
        "파일 크기를 비교하고 JPEG를 개별 파일로 저장하거나 ZIP 파일 하나로 묶어 저장하세요.",
      "opencode-review":
        "파일을 검토 완료로 표시하고 다음 변경 사항으로 이동하세요.",
      "figcraft-classic-tools":
        "도구를 상단에 고정하고 왼쪽에 레이어를, 오른쪽에 디자인 설정을 표시하세요.",
      "photocraft-history-wipe":
        "구분선을 드래그해 캔버스와 작업 내역에 고정한 버전을 비교하세요.",
      "photocraft-clean-cutout":
        "macOS 14 이상에서 Agent-Native Desktop으로 Apple의 피사체 감지를 사용하세요. 독립 실행형 PhotoCraft는 자체 오려내기 기능을 사용합니다.",
      "pdfcraft-compare-ocr":
        "스캔한 PDF의 텍스트를 새 OCR 결과와 비교하고 선택한 수정만 적용하세요.",
      "hyperframes-linked-narration":
        "새 녹음을 들어 보고 자막과 오디오를 한 번에 교체하세요.",
      "appflowy-export-markdown":
        "페이지나 스페이스를 제목, 체크리스트, 간단한 표, 코드와 함께 Markdown으로 내보내세요.",
      "excalidraw-paste-table":
        "복사한 스프레드시트 셀을 한 번 붙여넣어 편집 가능한 화이트보드 표로 바꿉니다.",
      "univer-compare-sheets":
        "시트의 두 버전에서 어떤 값이 바뀌었는지 정확히 확인합니다.",
      "univer-formula-auditor":
        "수식을 단계별로 살펴보며 입력 셀과 결과를 직접 사용하는 셀을 강조하세요.",
      "univer-match-names":
        "두 목록에서 'Acme, Inc.'와 'ACME Incorporated'를 서로 짝짓고, 애매한 항목은 검토할 수 있도록 남겨 둡니다.",
      "univer-split-rows":
        "쉼표로 구분된 손님 명단을 한 사람당 한 행으로 바꾸고 이벤트 세부 정보를 각 행에 복사합니다.",
      "univer-unpivot-columns":
        "고객 이름은 유지하면서 월별 열을 날짜와 매출 행으로 바꾸세요.",
      "excalidraw-tidy-diagram":
        "뒤엉킨 흐름도를 화살표 연결은 유지한 채 읽기 쉬운 행으로 정리합니다.",
      "excalidraw-slides":
        "화살표 키로 프레임 사이를 이동하고 Esc를 눌러 캔버스로 돌아갑니다.",
      "appflowy-assistant": "페이지에서 선택한 텍스트에 대해 질문합니다.",
      "excalidraw-agent-mentions":
        "다이어그램 댓글에서 @Claude나 @ChatGPT를 태그해 빠진 단계를 물어보세요.",
      "excalidraw-export-grid":
        "PNG나 SVG로 내보낼 때 그림 뒤의 격자를 유지하세요.",
      "excalidraw-highlight-words":
        "문단을 별도 상자로 나누지 않고 마감 기한만 노란색으로 표시합니다.",
      "excalidraw-insert-equation":
        "LaTeX 분수를 입력하면 보드에서 다시 열어 편집할 수 있는 선명한 수식이 만들어집니다.",
      "drawio-loose-connectors":
        "저장한 다이어그램에서 도형 근처의 연결되지 않은 끝을 메뉴 막대에서 찾습니다.",
      "drawio-compare-revisions":
        "저장한 두 다이어그램 사이의 라벨과 연결 변경을 메뉴 막대에서 검토합니다.",
      "rustyfiles-compare-folders":
        "메뉴 막대에서 두 폴더의 누락되거나 변경된 파일을 찾습니다.",
      "univer-agent-mentions":
        "셀 댓글에서 @Claude 또는 @ChatGPT를 태그하고 같은 스레드에서 답글을 답니다.",
      "appflowy-agent-mentions":
        "댓글에서 메모나 선택한 텍스트에 대해 @Claude 또는 @ChatGPT에게 질문합니다.",
      "excalidraw-select-branch":
        "다른 가지와 공유하는 도형은 그대로 두고 순서도의 한 가지를 함께 끌어 옮기세요.",
      "gridcraft-compare-sheets":
        "두 시트 사이에서 변경, 추가, 제거된 값을 강조 표시합니다.",
      "gridcraft-unpivot-columns":
        "월별 열을 새 시트의 행으로 바꾸고 원본은 그대로 둡니다.",
      "hyperframes-copy-chapters":
        "동영상 설명에 넣을 챕터 제목과 타임스탬프를 복사하세요.",
      "memos-carry-unfinished":
        "메모에서 체크하지 않은 할 일만 가져와 연결된 초안을 시작합니다.",
      "memos-split-headings":
        "각 Markdown 제목을 검토하고 제목마다 연결된 메모를 만듭니다.",
      "univer-highlight-duplicates":
        "반복되는 값이나 행을 찾고 정리된 데이터를 새 시트로 복사합니다.",
      "univer-quick-pivot":
        "매출을 지역과 월별로 묶는 방식을 정하고 합계를 새 시트에 넣으세요.",
      "posthog-pin-baseline":
        "불러온 숫자 타일의 값을 고정하고 대시보드를 새로 고칠 때 무엇이 변하는지 확인합니다.",
      "univer-keep-latest":
        "각 ID의 가장 최신 행을 유지하고 오래된 행은 참조용으로 저장합니다.",
      "design-check-tap-zones": "작거나 겹치는 터치 대상을 강조 표시합니다.",
      "design-stress-text": "디자인을 바꾸지 않고 레이블 길이를 35% 늘립니다.",
      "figcraft-simulate-colorblindness":
        "색상을 바꾸지 않고 네 가지 유형의 색각 이상에서 디자인이 어떻게 보이는지 확인하세요.",
      "openpencil-merge-shades":
        "아이콘 세트에서 비슷한 채우기와 선을 각 그룹에서 가장 많이 쓰인 색조로 맞추세요.",
      "openpencil-simulate-colorblindness":
        "색을 다르게 인식하는 사람에게 디자인이 어떻게 보일지 미리 확인하세요.",
      "openslide-print-handouts":
        "PDF 페이지마다 슬라이드 세 장을 줄이 그어진 메모 공간과 나란히 배치하세요.",
      "pdfcraft-find-duplicates":
        "합친 PDF에서 반복되는 페이지를 찾아 남길 페이지를 고르세요.",
      "photocraft-layer-names":
        "그림은 그대로 두고 선택한 레이어 이름의 일부를 바꿉니다.",
      "openpencil-copy-all-text":
        "프레임이나 여러 레이어의 문구를 번역용으로 복사하세요.",
      "pdfcraft-find-blanks":
        "양면 스캔에서 빈 페이지로 보이는 페이지를 확인하고 선택한 페이지만 삭제하세요.",
      "figcraft-original-tabs": "디자인 파일을 각각 별도의 탭에서 여세요.",
      "figcraft-agent-mentions": "디자인 댓글에서 Claude나 Codex를 태그하세요.",
      "chrome-devtools-responsive-bar":
        "로컬 페이지가 뷰포트 가장자리를 넘어가게 만드는 요소를 찾으세요.",
      "figcraft-compare-gaps":
        "한 줄로 놓인 카드에서 간격이 고르지 않은 한 곳을 찾아내세요.",
      "figcraft-export-presets":
        "레이어나 프레임에 1x, 2x, 3x PNG 내보내기를 한 번에 추가하세요.",
      "figcraft-merge-shades":
        "선택 영역에서 비슷한 채우기 색상을 합치되 의도한 차이는 유지합니다.",
      "figcraft-stress-test-text":
        "레이블을 35% 늘려 디자인을 번역했을 때 어떤 버튼이 깨지는지 확인하세요.",
      "figcraft-swatch-pinning":
        "좋아하는 색상 견본을 색상 선택기에 고정하고 여러 파일에서 재사용하세요.",
      "openpencil-agent-mentions":
        "디자인 댓글에서 @Claude나 @ChatGPT를 태그해 텍스트나 레이아웃을 편집하게 하세요.",
      "openpencil-remap-fonts":
        "서체를 바꾸고 없는 글꼴 굵기를 대신할 글꼴을 선택하세요.",
      "openpencil-spacing-guides":
        "요소를 옮기기 전에 도형 사이의 간격을 픽셀 단위로 측정하세요.",
      "openpencil-stress-test-text":
        "프레임 사본에서 악센트 부호가 붙은 더 긴 레이블을 미리 보고, 번역 전에 잘리는 텍스트를 찾아내세요.",
      "openslide-agent-mentions":
        "슬라이드 댓글에서 @Claude나 @ChatGPT를 태그해 선택한 텍스트나 영역에 대한 제안을 받으세요.",
      "openslide-loop-slides":
        "반복을 시작할 슬라이드와 각 슬라이드를 표시할 시간을 선택하세요.",
      "openslide-skip-slides":
        "기술 슬라이드를 프레젠테이션에서 삭제하지 않고 짧은 버전으로 발표하세요.",
      "openslide-speaker-notes":
        "슬라이드마다 제한 시간을 정하고 리허설에서 시간을 넘기는 슬라이드를 확인하세요.",
      "pdfcraft-agent-mentions":
        "PDF 댓글에서 @Claude나 @ChatGPT에게 조항에 대해 물어보세요.",
      "storybook-story-jump":
        "상단 바에서 원하는 스토리를 골라 로컬 Storybook에서 여세요.",
      "storybook-viewport-bar":
        "스토리가 모바일, 태블릿, 전체 너비 화면에 맞는지 확인하세요.",
      "comfyui-compare-workflows":
        "Workflow를 열어 시드, 단계, 샘플러, 연결을 다른 JSON 파일과 비교하세요.",
      "comfyui-trace-inputs":
        "노드를 마우스 오른쪽 버튼으로 클릭해 그 노드에 입력되는 모든 항목을 선택하세요. Esc를 누르면 선택이 해제됩니다.",
      "openpencil-export-sets":
        "선택한 각 레이어를 SVG와 세 가지 크기의 PNG로 하나의 ZIP에 내보내세요.",
      "clips-copy-chapters":
        "편집한 챕터를 미리 보고 YouTube 타임스탬프로 복사하세요.",
      "clips-loop-selection":
        "Escape를 누를 때까지 선택한 녹취록 구간을 반복 재생하세요.",
      "opendaw-strip-silence":
        "보컬 테이크 사이의 무음을 잘라내면서 모든 프레이즈의 박자를 그대로 유지하세요.",
      "photocraft-separate-texture":
        "사진 레이어를 질감과 색조로 나눠 각각 따로 보정하세요.",
      "super-productivity-freshstart":
        "마감일은 그대로 두고 밀린 할 일의 일정을 한 번에 다시 잡으세요.",
      "photocraft-darkroom":
        "어두운 작업 공간과 떠 있는 패널로 사진을 더 넓게 보세요.",
      "photocraft-agent-mentions":
        "레이어에 대해 @Claude나 @Codex에게 묻고 해당 댓글 스레드에서 답을 받으세요.",
      "brave-ask-my-tabs":
        "선택한 탭을 하나의 질문으로 모으고, 공유하기 전에 출처와 표현을 확인하세요.",
      "compositor-compare-edits":
        "메뉴 막대에서 저장된 프로젝트나 이미지 두 개를 구분선을 드래그하며 비교하세요.",
      "helio-arpeggio-patterns":
        "선택한 코드에서 아르페지오 패턴 다섯 가지를 시도해 보세요.",
      "helio-custom-scale":
        "편집할 수 있는 블루스 스케일을 추가하세요. 아직 사용자 지정 스케일을 추가하지 않은 경우에 사용하세요.",
      "opendaw-select-alternates":
        "두 번째, 세 번째 또는 네 번째마다 노트를 선택해 함께 편집하세요.",
      "squoosh-choose-background":
        "JPEG로 내보내기 전에 투명 로고를 정확한 브랜드 색상 위에 올려놓으세요.",
      "squoosh-crop-freely":
        "유지할 부분에 맞춰 자르기 영역을 드래그하고, 잘라낸 바로 그 이미지로 두 인코더를 비교하세요.",
      "squoosh-limit-size":
        "파일 크기 제한에 맞게 JPEG, WebP, AVIF 품질을 자동으로 조정하세요.",
      "squoosh-presets":
        "웹 이미지, 아바타 또는 소셜 게시물용 레시피를 선택한 뒤 품질을 미세 조정하세요.",
      "zen-agent-split-view":
        "Zen 사이드바에서 현재 페이지 옆에 Agent-Native를 여세요.",
      "zen-ask-my-tabs":
        "질문할 탭을 고르고 어시스턴트와 공유할 내용을 확인하세요.",
      "zen-link-scrolling": "분할 보기에서 문서의 두 버전을 함께 스크롤하세요.",
      "zen-snooze-tabs":
        "리서치 탭을 내일 아침까지 치워 두고 원래 워크스페이스에서 다시 열리게 하세요.",
      "zen-tab-cleanup":
        "중복되거나 사용하지 않는 탭을 한 번에 닫고 나중에 복원하세요.",
      "zen-website-redesign":
        "특정 사이트에 적용할 글꼴 크기와 대비 설정을 저장하세요.",
      "immich-selection-focus":
        "사진을 고르는 동안 선택되지 않은 썸네일을 어둡게 표시하세요.",
      "immich-thumbnail-privacy":
        "마우스를 올리거나 키보드로 포커스를 옮겨 각 사진을 표시하세요.",
      "syncthing-sync-help":
        "폴더 이름, 경로, 기기 ID가 생략된 보고서를 검토하세요.",
      "super-productivity-quick-capture":
        "한 줄에 할 일, 날짜, #project, 소요 시간을 입력하세요. Enter를 눌러 저장하세요.",
      "syncthing-test-ignores":
        "저장하기 전에 상대 경로를 Ignore Patterns에 붙여넣어 처음 일치하는 규칙을 확인하세요.",
      "immich-compare-details":
        "사진 두 장을 함께 확대하고 이동해 같은 부분을 나란히 비교하세요.",
      "immich-rank-sharpness":
        "남길 사진을 고르기 전에 거의 똑같은 사진 중 디테일이 가장 선명한 것을 확인하세요.",
      "dbeaver-copy-mermaid":
        "편집 가능한 데이터베이스 관계 다이어그램을 README에 바로 붙여넣으세요.",
      "ghostty-toggle-tabs":
        "Command+B를 누르면 Ghostty의 이전 탭으로 돌아가고, 다시 누르면 원래 탭으로 돌아옵니다.",
      "zed-compare-syntax":
        "서식 수정이 가득한 파일에서 바뀐 표현식 하나만 확인하세요.",
      "zed-open-workspace":
        "VS Code 워크스페이스 파일을 열고 모든 로컬 프로젝트 폴더가 Zed에 함께 나타나는 것을 확인하세요.",
      "rscode-pr-map":
        "변경된 모든 파일을 폴더별 트리맵 타일로 보고 클릭 한 번으로 네이티브 diff를 엽니다.",
      "rscode-peel-stack":
        "커밋이나 브랜치 스택을 하나의 diff로 읽고 원하는 레이어만 따로 펼쳐 확인합니다.",
      "code-server-vertical-tabs":
        "세로 사이드바에서 에디터 그룹별로 열린 파일을 검색하세요.",
      "mail-priority-inbox": "중요한 대화를 먼저 표시하세요.",
      "calendar-conflict-preview":
        "겹치는 일정을 확인하고 저장하기 전에 다른 시간을 최대 두 개까지 시험해 보세요.",
      "mail-split-pane":
        "왼쪽에 받은 편지함을 두고 오른쪽에서 선택한 대화를 읽으세요.",
      inbox: "답변, 계획 검토 또는 승인이 필요한 채팅을 확인하세요.",
      "calendar-focus-blocks":
        "집중할 시간을 정하고 캘린더에서 비어 있는 시간을 찾으세요.",
      "mail-compose-dock": "받은 편지함을 둘러보면서 초안을 작성하세요.",
      "mail-unanswered-questions": "초안이 아직 답하지 않은 질문을 찾아내세요.",
      "calendar-meeting-briefs":
        "이벤트를 바탕으로 비공개 브리핑을 준비하세요.",
      "dbeaver-assistant":
        "선택한 SQL을 실행하지 않고도 그 내용에 대해 물어보세요.",
      "last-project":
        "⌘N을 눌러 현재 프로젝트나 마지막으로 사용한 프로젝트에서 채팅을 시작하세요. 사용할 수 있는 프로젝트가 없으면 하나를 선택하세요.",
      "codeedit-review-changes":
        "메뉴 막대에서 코드 변경 사항을 단계별로 살펴보고 확인한 항목에 표시하세요.",
      "ghostty-assistant-handoff":
        "Cmd+Shift+A를 누르면 터미널 기록 파일의 경로가, Cmd+Option+A를 누르면 현재 화면만 담은 파일의 경로가 복사됩니다.",
      "ghostty-fix-this-error":
        "오류를 선택하고 ⇧⌘I를 눌러 Agent-Native에 수정 방법을 물어보세요.",
      "ghostty-natural-language-terminal":
        "⌘I를 눌러 원하는 것을 설명하고 Agent-Native에게 셸 명령을 요청하세요.",
      "lapce-review-changes":
        "메뉴 막대에서 코드 변경 사항을 단계별로 살펴보고 확인한 항목에 표시하세요.",
      "openclaw-prompt-preflight":
        "프롬프트를 보내기 전에 위험한 명령에 대한 경고를 확인하세요.",
      "openclaw-session-brief-export":
        "첫 요청과 최신 메시지의 일부를 수정할 수 있는 인계 메모로 복사하세요.",
      "opencode-diff-bookmarks":
        "나중에 다시 볼 diff 조각을 고정하고 워크스페이스 전체에서 검토한 파일을 추적하세요.",
      "zed-agent-tasks":
        "선택한 코드를 파일 이름과 줄 번호와 함께 저장해 어시스턴트에게 물어보세요.",
      "code-server-ask-selection":
        "선택한 코드와 파일 이름을 복사해 채팅에 사용하세요.",
      "code-server-modern-workbench":
        "도구 모음을 사이드바 위로 이동하고 Cmd+K를 눌러 선택한 코드에 대해 에이전트에게 물어보세요.",
      "dbeaver-query-studio":
        "더 작은 도구 모음과 줄무늬가 있는 컴팩트한 행으로 더 많은 SQL과 결과를 확인하세요.",
      "zed-cursor-mode":
        "익숙한 VS Code 및 Cursor 단축키로 Cursor의 라이트 및 다크 테마를 사용하세요.",
      "code-server-route-comments":
        "// @Claude나 // @ChatGPT 검토 메모를 해당 부분만 고치는 수정안으로 바꾸고, 적용하기 전에 확인하세요.",
      "immich-library-shortcuts":
        "Alt + Shift + 1, 2 또는 3을 눌러 사진, 앨범 또는 즐겨찾기를 엽니다.",
      "zen-smart-history":
        "키보드로 날짜 범위를 지정하여 특정 사이트의 방문 기록을 검색합니다.",
      "chrome-devtools-quick-ports":
        "한 번의 클릭으로 Vite, Next.js, Astro 또는 Storybook의 localhost 주소를 입력합니다. 포트를 스캔하지 않습니다.",
    },
    modImages: {
      figcraft: {
        before: "선택한 레이어 아래에 떠 있는 도구 모음",
        after: "같은 레이어가 선택된 상태에서 상단에 고정된 도구 모음",
      },
      pdfcraft: {
        before: "기존 청구서 번호 유지",
        after: "수정한 합계를 교체 대상으로 선택",
      },
      hyperframes: {
        before: "원래 자막과 비교할 새 녹음",
        after: "업데이트된 자막과 녹음 및 실행 취소 버튼",
      },
    },
    freeAlternative: "{{product}}의 무료 오픈 소스 대안",
    installCount_one: "{{formatted}}회 설치",
    installCount_other: "{{formatted}}회 설치",
    modInstallOptions: "터미널 또는 에이전트 사용",
    skillInstall: "스킬로 설치",
    installSkill: "먼저 스킬 설치",
    terminalInstall: "터미널에서 설치",
    excalidrawIntro:
      "공유 화이트보드에 순서도를 그려 보세요. Tidy diagram을 추가해 연결된 도형을 정렬하거나 스프레드시트의 셀을 편집 가능한 표로 붙여넣을 수 있습니다.",
    otherAlternatives: "{{product}}의 다른 대안",
    sourceChecked: "{{date}} 확인",
    openpencilIntro:
      ".fig 파일을 열고 내 기기에서 레이어를 편집하세요. Agent-Native에서 OpenPencil에 모드를 추가해 글꼴을 다시 지정하거나 레이어 사이의 간격을 확인할 수 있습니다.",
    figcraftIntro:
      "여러 화면을 연결해 클릭할 수 있는 프로토타입을 만드세요. Agent-Native에서 FigCraft에 모드를 추가해 터치 영역이 너무 작은 곳을 찾거나 긴 레이블이 잘리지 않는지 확인할 수 있습니다.",
    photocraftIntro:
      "레이어와 마스크로 사진을 편집하세요. Agent-Native에서 PhotoCraft에 구분선을 추가하면 선을 드래그해 편집한 사진과 이전 버전을 비교할 수 있습니다.",
    modDetail: {
      about: "{{app}} 소개",
      more: "{{app}}의 다른 모드",
      alternativeInfo:
        "{{app}}은(는) {{product}}을(를) 대체할 수 있는 오픈 소스 앱입니다. 무료로 다운로드하고 Agent-Native로 맞춤 설정하세요.",
      appInfo:
        "{{app}}을(를) 무료로 다운로드하고 Agent-Native로 맞춤 설정하세요.",
      unavailable: "{{name}}는 지금 설치할 수 없습니다.",
      spedUp: "녹화 영상을 배속 처리했습니다.",
      get: "이 모드 받기",
      forApp: "{{app}}용",
      selectMod: "{{app}} 페이지의 모드에서 {{name}}을 선택하세요.",
      before: "변경 전",
      after: "변경 후",
      figcraft:
        "View → Panels에서 Classic UI를 선택하세요. 왼쪽에서 레이어를 선택한 다음 오른쪽에서 채우기 설정을 조정하세요. 같은 메뉴에서 이전 화면으로 돌아가도 캔버스의 요소는 그대로 유지됩니다. 도구 모음이 작게 표시되면 편집기 너비를 늘리세요.",
      pdfcraft:
        "OCR Verify에서 포함된 텍스트를 새 스캔 결과와 비교하세요. 청구서 번호는 유지하고 올바른 합계를 선택한 후 변경 사항을 적용하세요.",
      hyperframes:
        "Narration에서 자막을 선택하고 문구를 수정한 다음 녹음본을 선택하세요. 두 녹음본을 모두 들어 보고 새 녹음이 다음 큐 전에 끝나는지 확인하세요. 변경 사항을 적용하면 텍스트와 오디오가 함께 업데이트됩니다.",
      host: "{{app}}용 모드",
    },
    community: {
      all: "전체",
      official: "공식",
      community: "커뮤니티",
      originLabel: "출처",
      shelf: "커뮤니티 모드",
      appsShelf: "커뮤니티 앱",
      byCreator: "{{creator}} 님",
      revision: "리비전 {{revision}}",
      basicPassedDetail: "기본 검사 통과",
      basicFailed: "기본 검사 실패",
      basicPending: "기본 검사 보류 중",
      basicNotRun: "기본 검사가 실행되지 않음",
      aiPassed: "AI가 코드에서 뚜렷한 보안 문제를 발견하지 못했습니다.",
      aiFailed: "Agent-Native AI 스캔에서 문제가 발견됨",
      aiPending: "Agent-Native AI 스캔 보류 중",
      securityChecks: "보안 검사",
      loadingChanges: "변경 사항을 불러오는 중…",
      changesError: "변경 사항을 불러올 수 없습니다.",
      viewChanges: "코드 변경 사항 보기",
      howChecksBody:
        "검사에서 유해한 코드를 놓칠 수 있습니다. 모드는 앱과 동일한 파일, 계정 및 도구를 사용할 수 있습니다. 삭제해도 이미 수행한 작업은 취소되지 않습니다.",
      t3Access:
        "이 모드는 T3 Code의 채팅, 파일 및 에이전트 도구에 접근할 수 있습니다.",
      accessTitle: "이 코드가 무엇을 할 수 있나요?",
      accessDescription:
        "커뮤니티 코드는 앱의 모든 부분을 변경할 수 있습니다. 파일을 읽거나, 명령을 실행하거나, 인터넷으로 데이터를 보낼 수 있습니다.",
      hostWarning:
        "{{creator}} 님을 신뢰하는 경우에만 설치하세요. 이 코드는 독립적인 검토를 거치지 않았습니다.",
      hostWarningAccess:
        "이 모드는 {{app}}에서 {{access}}을(를) 사용할 수 있습니다.",
      loading: "커뮤니티 모드를 불러오는 중…",
      appsLoading: "커뮤니티 앱을 불러오는 중…",
      loadError:
        "지금은 커뮤니티 모드를 불러올 수 없습니다. 공식 모드는 계속 작동합니다.",
      loadErrorTitle: "커뮤니티 모드를 불러올 수 없습니다",
      empty: "지금은 등록된 커뮤니티 모드가 없습니다.",
      appsLoadErrorTitle: "커뮤니티 앱을 불러올 수 없습니다",
      appsLoadError:
        "지금은 커뮤니티 앱을 불러올 수 없습니다. 공식 앱은 계속 작동합니다.",
      appsEmpty: "지금은 등록된 커뮤니티 앱이 없습니다.",
      retry: "다시 시도",
      share: "링크 복사",
      copied: "링크가 복사되었습니다",
      copyFailed: "주소 표시줄에서 링크를 복사하세요.",
      inspect: "터미널에서 확인",
      homepage: "제작자 홈페이지",
      source: "GitHub에서 소스 보기",
    },
    report: {
      button: "신고",
      title: "이 모드 신고",
      appTitle: "이 앱 신고",
      body: "{{name}}에서 어떤 일이 있었는지 알려 주세요.",
      reasonLabel: "무엇이 잘못되었나요?",
      reasonPlaceholder: "이 리비전의 문제를 설명해 주세요.",
      reasonHint: "비밀번호나 개인정보는 적지 마세요.",
      send: "신고 보내기",
      sending: "보내는 중…",
      cancel: "취소",
      done: "완료",
      sentTitle: "신고해 주셔서 감사합니다",
      sentBody:
        "이 리비전을 검토하겠습니다. 신고해도 설치된 사본은 바뀌지 않습니다. 더 이상 필요하지 않으면 Agent-Native에서 모드를 제거하세요.",
      appSentBody:
        "이 신고를 검토하겠습니다. 설치된 사본은 제거할 때까지 컴퓨터에 남아 있습니다.",
      error:
        "신고를 보내지 못했습니다. 입력한 내용은 그대로 있습니다. 잠시 후 다시 시도해 주세요.",
      limit:
        "지금은 신고가 많습니다. 입력한 내용은 그대로 있습니다. 나중에 다시 시도해 주세요.",
    },
    storeName: "앱 및 모드",
    discover: "둘러보기",
    openInApp: "앱에서 열기",
    openInAgentNative: "Agent-Native에서 열기",
    seeAllMods: "모든 모드 보기",
    trademarkNotice:
      "모든 상표는 해당 소유자에게 있습니다. 목록 게재는 제휴나 보증을 의미하지 않습니다.",
    seeAll: "모두 보기",
    featured: "추천 앱",
    creative: "창작 도구",
    communication: "커뮤니케이션",
    data: "데이터 및 다이어그램",
    media: "오디오 및 동영상",
    popularMods: "인기 모드",
    searchMods: "모드 검색",
    viewDetails: "보기",
    linuxOnly: "Linux 전용",
    overview: "개요",
    sort: "정렬 기준",
    category: "카테고리",
    stars: "GitHub 스타",
    name: "이름",
    productivity: "생산성",
    documents: "문서와 메모",
    utilities: "브라우저 및 유틸리티",
    develop: "개발 도구",
    modsShelf: "무료 모드",
    title: "한 사람 한 사람에게 맞춰지는 앱.",
    tagline:
      "내 것으로 만들 수 있는 오픈 소스 앱을 포함한 무료 앱. AI 에이전트에게 바꿀 내용을 말하거나 커뮤니티 모드를 설치하세요. 사용 중인 Claude 또는 ChatGPT 요금제로 작동합니다.",
    demo: "FigCraft에 모드 두 개를 설치하고 Claude에게 텍스트만 편집하는 도구를 요청합니다.",
    appsPageTitle: "대부분 오픈 소스인 무료 앱",
    browseAll: "모든 앱 보기",
    mods: "무료 모드",
    framework:
      "Agent-Native 프레임워크로 사람과 에이전트가 같은 도구와 데이터를 사용해 함께 앱을 맞춤 설정합니다.",
    download: "macOS용 다운로드",
    apps: "앱",
    reviewHeading: "{{app}} 리뷰",
    reviews: "리뷰",
    intro:
      "지금 쓰는 앱 이름으로 무료 대안을 찾아보세요. 대부분 오픈 소스이며 모드로 기능을 추가할 수 있는 앱도 많습니다.",
    search: "앱 검색",
    results: "검색 결과",
    more: "다른 앱",
    clear: "검색 지우기",
    make: "프레임워크로 앱 만들기",
    templates: "작동하는 템플릿으로 시작",
    begin: "시작하기",
    all: "모든 앱",
    get: "Agent-Native 다운로드",
    source: "소스 보기",
    builtWith: "Agent-Native로 만든 앱",
    explore: "더 둘러보기",
    open: "{{app}} 열기",
    desktop: "데스크톱 미리보기",
    web: "웹 앱",
    project: "원본 프로젝트",
    view: "앱 보기",
    sidebarMod: "채팅을 고정하고 답장을 한눈에 확인하세요.",
    pickerMod: "에이전트에게 바꿀 페이지 요소를 알려 주세요.",
    cornersMod: "버튼과 입력란의 모서리를 각지게 만드세요.",
    scrollMod: "스크롤 막대를 더 쉽게 잡으세요.",
    craftTagline: "{{product}}의 오픈 소스 대안",
    summaries: {
      handy: "컴퓨터의 음성 인식으로 어떤 앱에든 받아쓰세요.",
      openwhispr: "컴퓨터에서 음성으로 입력하거나 녹음을 텍스트로 변환하세요.",
      yogurt: "통화를 녹음하고 내 컴퓨터에서 회의록을 작성하세요.",
      meetily: "회의 녹음을 텍스트와 요약으로 변환합니다.",
      hex: "Hex를 사용해 음성을 오프라인 텍스트로 변환하세요.",
      opendesign: "프로토타입의 특정 부분에 의견을 남기세요.",
      pireel: "클립을 다듬고 자막을 넣어 MP4로 내보내세요.",
      presenton: "직접 또는 원하는 AI 모델로 슬라이드 초안을 만드세요.",

      anarlog: "회의를 녹음하고 메모하세요.",
      kdenlive:
        "Apple 실리콘 Mac에서 멀티트랙 타임라인으로 동영상을 편집합니다.",
      audacity: "팟캐스트, 인터뷰, 내레이션의 잡음을 줄이고 잘라 내세요.",
      "chrome-devtools": "Chromium에서 로컬 웹페이지를 검사하세요.",
      codeedit: "Swift로 만든 네이티브 편집기에서 프로젝트를 편집하세요.",
      compositor: "Mac에서 포스터를 만들고 레이어로 사진을 편집하세요.",
      helio: "하나의 노트 그리드에서 멜로디와 코드를 작성하세요.",
      immich: "Linux x64에서 사진과 동영상을 로컬로 정리하세요.",
      lapce: "Rust로 작성된 빠른 에디터에서 코드를 편집하세요.",
      rscode:
        "Rust로 다시 만든 Visual Studio Code. 기존 VS Code 설정, 단축키, 확장을 그대로 사용할 수 있습니다.",
      musescore: "악보를 쓰고 들어 본 뒤 파트보를 모두 인쇄하세요.",
      opendaw: "내장 악기로 비트와 노래를 만드세요.",
      drawio: "오프라인에서 순서도와 네트워크 다이어그램을 그립니다.",
      rustyfiles: "Rust로 작성된 빠른 파일 관리자입니다.",
      storybook: "로컬 Storybook에서 구성 요소를 미리 보고 조정하세요.",
      appflowy: "노트와 데이터베이스로 프로젝트를 계획하세요.",
      dbeaver:
        "테이블을 살펴보고 SQL을 실행하고 데이터베이스 간에 데이터를 옮기세요.",
      posthog: "PostHog 프로젝트의 대시보드를 살펴보세요.",
      plannotator: "계획에 주석을 달고 변경 사항을 검토하세요.",
      hyperframes: "웹페이지를 수정해서 다시 쓸 수 있는 영상으로 만드세요.",
      clips: "화면을 녹화해 사용법을 공유하세요.",
      design: "프롬프트로 실제 작동하는 HTML 프로토타입을 만드세요.",
      mail: "기존 Gmail 받은편지함에서 메일을 읽고 답장하세요.",
      calendar: "사용 중인 Google Calendar와 동기화하세요.",
      "super-productivity":
        "계정 없이 오프라인으로 할 일을 계획하고 시간을 기록하세요.",
      readest: "전자책을 읽고 구절을 강조하거나 메모하세요.",
      marimo: "반응형 Python 노트북에서 데이터를 살펴보세요.",
      drawdb: "데이터베이스 테이블을 설계하고 SQL을 생성하세요.",
      figcraft: "인터페이스와 인터랙티브 프로토타입 설계.",
      photocraft: "사진과 마스크, PSD 레이어 편집.",
      vectorcraft: "로고와 아이콘을 그리거나 사진을 도형으로 바꾸세요.",
      filmcraft: "영상을 자르고 소리를 믹싱하고 자막을 넣으세요.",
      lightcraft: "사진을 비교해 마음에 드는 것을 고르고 빛과 색을 조정하세요.",
      pdfcraft: "PDF를 합치고 페이지를 회전하고 필요 없는 페이지를 삭제하세요.",
      effectcraft: "제목에 움직임을 주고 시각 효과를 레이어로 쌓으세요.",
      designcraft: "책, 잡지, 보고서의 지면을 구성하세요.",
      wordcraft: "보고서를 쓰고 Word 문서를 편집하세요.",
      soundcraft: "목소리와 음악을 믹싱해 프로그램을 완성하세요.",
      deckcraft: "PowerPoint 슬라이드를 편집하고 발표를 연습하세요.",
      cadcraft: "2D 도면을 그리고 DXF 파일에 정확한 치수를 넣으세요.",
      gridcraft: "스프레드시트로 예산을 짜고 매출을 차트로 나타내세요.",
      texturecraft: "3D 모델에 텍스처 그리기.",
      materialcraft: "블록을 연결해 3D 모델용 반복 텍스처를 만드세요.",
      solidcraft: "치수를 넣은 스케치로 3D 프린팅용 부품을 설계하세요.",
      notecraft: "노트를 쓰고 스케치하세요. 페이지는 앱 안에 남습니다.",
      mailcraft:
        "샘플 메일을 사용해 보거나 저장된 .eml 및 .mbox 파일을 가져오세요. Mac에서는 Get이 Mac edition을 빌드합니다.",
      artcraft: "AI로 이미지와 동영상 생성.",
      anicraft: "2D 벡터 애니메이션 제작.",
      fontcraft: "글꼴 비교 및 관리.",
      loopcraft: "비트 제작과 편곡.",
      stencilcraft: "절단용 도안 제작.",
      opencode: "원하는 AI 모델로 코드를 작성하고 편집하세요.",
      t3: "한 앱에서 사용하는 Claude Code와 Codex.",
      excalidraw: "손으로 그린 듯한 화이트보드에서 다이어그램을 스케치하세요.",
      mermaid: "텍스트로 순서도와 시퀀스 다이어그램 만들기.",
      squoosh: "이미지 압축과 화질 비교.",
      jsoncrack: "대화형 그래프로 JSON 탐색.",
      "actual-budget": "내 컴퓨터에만 저장되는 월 예산 관리.",
      stackedit: "실시간 미리보기로 Markdown 작성.",
      svgedit: "아이콘 그리기와 SVG 편집.",
      jspaint: "클래식 그림판 도구로 스케치하고 픽셀 아트를 그리세요.",
      graphviz: "DOT 텍스트를 입력하는 대로 바뀌는 다이어그램으로 만드세요.",
      memos: "메모를 남기고 태그로 찾으세요.",
      "open-webui":
        "내 컴퓨터에 있거나 연결한 제공업체의 AI 모델과 대화하세요.",
      zen: "워크스페이스와 분할 보기를 갖춘 Firefox 기반 브라우저입니다.",
      syncthing: "폴더를 다른 기기와 비공개로 동기화하세요.",
      openslide: "와이드스크린 슬라이드를 만들고 발표하세요.",
      brave: "광고와 트래커를 차단해 더 빠르고 프라이빗하게 탐색하세요.",
      univer: "Mac에서 목록을 정렬하고 합계를 계산하세요.",
      mailspring: "여러 계정의 메일을 빠른 받은편지함 하나에서 읽으세요.",
      "code-server": "브라우저에서 실행되는 오픈 소스 VS Code입니다.",
      zed: "고성능 오픈 소스 코드 에디터입니다.",
      ghostty: "네이티브 인터페이스를 갖춘 빠른 GPU 가속 터미널입니다.",
      openclaw: "내 컴퓨터에서 쓰는 오픈 소스 AI 어시스턴트입니다.",
      markmap: "Markdown 개요를 인터랙티브 마인드맵으로 바꾸세요.",
      worldmonitor: "전 세계 뉴스와 이벤트를 라이브 지도 하나로 추적하세요.",
      openpencil: "Figma 파일을 열고 로컬 사본을 편집하세요.",
      sculta: "3D 부품을 모델링하고 GLB, STL 또는 STEP으로 내보내세요.",
      comfyui: "AI 이미지를 만드는 과정을 저장하고 다시 사용하세요.",
      pixelorama:
        "픽셀 아트를 그리고 스프라이트를 프레임 단위로 애니메이션하세요.",
      opencut: "타임라인에서 영상을 편집하고 파일은 기기에 보관하세요.",
    },
  },
  siteContent: {
    articlesMetaTitle: "AI 에이전트 실무 가이드",
    articlesPage: "{{page}}페이지",
    recipeWhen: "언제",
    howOften: "빈도",
    filterRole: "역할",
    filterAll: "전체",
    filterEngineering: "엔지니어링",
    filterProduct: "제품",
    filterDesign: "디자인",
    filterMarketing: "마케팅",
    filterRevops: "RevOps",
    filterSales: "영업",
    filterFounders: "창업자",
    filterFinance: "재무",
    filterEmpty: "이 필터와 일치하는 사용 사례가 없습니다.",
    filterClear: "필터 초기화",
    browseArticles: "또는 {{articles}}에서 템플릿과 사용 방법을 찾아보세요.",
    articlesLink: "글",
    whatYouUse: "사용하는 도구",
    usedFor: "용도",
    whereItBreaks: "한계점",
    updatedDate: "업데이트: {{date}}",
    publishedDate: "게시: {{date}}",
    useCases: "사용 사례",
    useCasesDescription: "앱별 반복 업무 페이지",
    useCasesTitle: "Agent-Native 앱과 AI 에이전트로 반복 업무 처리하기",
    useCasesIntro:
      "반복해서 하는 업무를 선택하거나 {{articles}}에서 템플릿과 사용 방법을 찾아보세요.",
    articles: "글",
    articlesIntro:
      "AI 코딩 도구 실험과, 매주 하는 회의·보고서·프레젠테이션을 돕는 단계별 가이드입니다.",
    articleCount_other: "글 {{count}}개",
    copyPage: "페이지 복사",
    enlargeImage: "이미지 확대",
    closeImage: "이미지 닫기",
    copyPrompt: "프롬프트 복사",
    promptHint: "프롬프트를 {{app}}의 입력창에 붙여 넣으세요.",
    copyLink: "링크 복사",
    copied: "복사됨",
    copyFailed: "복사하지 못했습니다. 다시 시도하세요.",
    breadcrumb: "탐색 경로",
    readTime_other: "읽는 시간 {{count}}분",
    partOf: "관련 사용 사례:",
    moreArticles: "{{category}} 글 더 보기",
    genericMore: "글 더 보기",
    showMore: "더 많은 글 표시",
    topics: {
      clips: "AI 에이전트가 활용할 수 있는 화면 녹화, 회의 및 받아쓰기",
      design: "AI 에이전트와 만드는 대화형 프로토타입",
      slides: "AI 에이전트와 만드는 브랜드에 맞는 프레젠테이션",
      plans: "AI 코딩 에이전트를 위한 시각적 계획 및 요약",
      analytics: "일상 언어 질문, 차트 및 대시보드",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "AI를 사용할 수 있는지 확인할 수 없습니다.",
    },
    common: { retry: "다시 시도" },
  },
  language: {
    label: "언어",
    system: "시스템",
    systemDescription: "브라우저 언어 사용",
    suggestionTitle: "이 페이지를 {{language}}로 읽을까요?",
    suggestionDescription: "브라우저 언어는 {{language}}입니다.",
    suggestionSwitch: "{{language}}로 전환",
    suggestionKeepEnglish: "영어 유지",
  },
  header: {
    docs: "문서",
    templates: "앱",
    download: "다운로드",
    skills: "스킬",
    searchAria: "문서 검색",
    searchPlaceholder: "문서 검색...",
    askAssistant: "AI에게 질문",
    toggleNavigation: "내비게이션 메뉴 전환",
    copyLogoSvg: "로고 SVG 복사",
    copyWordmark: "워드마크 복사",
    brandAssets: "브랜드 자료",
    tryNow: "지금 사용해보기",
  },
  footer: {
    download: "다운로드",
    pricing: "요금",
    brand: "브랜드",
    privacy: "개인정보",
    terms: "약관",
  },
  feedback: {
    gradeRule:
      "직접 사용한 사람의 후기가 3건 이상이면 등급을 매깁니다. 3~9건은 소규모 표본입니다. 3건 미만이면 종합 점수에서 제외합니다.",
    fileRule:
      "다른 사람이 공개한 파일을 사용합니다. 해당 형식의 공개 프로젝트가 없으면 원래 앱에서 직접 10개를 만들고 그 사실을 밝힙니다.",
    smallSample: "소규모 표본",
    noPublic: "아직 공개 리뷰 없음",
    onlyOne: "아직 공개 리뷰 1건뿐",
    onlyTwo: "아직 공개 리뷰 2건뿐",
    label: "피드백",
    placeholder: "이 문서를 더 좋게 만들 방법을 알려주세요.",
    barPositive: "긍정적",
    barMixed: "복합적",
    barNegative: "부정적",
    title: "{{name}}에 대해 사용자가 말하는 것",
    from: "출처: {{sources}}",
    sourcesMethod: "방법론 및 출처",
    evidence: "후기 읽기",
    love: "사용자가 좋아하는 점",
    miss: "사용자가 아쉬워하는 점",
    countedOne:
      "한 사람의 후기입니다. 등급을 받으려면 {{reportsNeeded}}개의 후기가 필요합니다.",
    countedMany:
      "직접 써 본 사람의 후기는 {{count}}개입니다. 등급을 받으려면 {{reportsNeeded}}개의 후기가 필요합니다.",
    reportsCount: "후기 {{total}}개",
    reportsCountOne: "후기 {{total}}개",
    twoRecent:
      "최근 직접 사용한 후기가 두 건뿐이라 등급을 매기기에 부족했습니다.",
    mobileReports:
      "후기 {{total}}개 중 {{mobile}}개는 iPhone 및 iPad 앱에 관한 내용입니다.",
    newerOnComputer:
      "iPhone과 iPad에 관한 후기는 이전에 수집한 것입니다. 새로 추가한 후기는 대부분 컴퓨터나 웹에서 사용한 경험입니다.",
    macLaunch:
      "부정적인 후기 2건은 모두 Mac(macOS Sequoia)에서 앱을 열지 못한 사람들의 것입니다.",
    alternativeToSince2023: "AlternativeTo 후기는 2023년 이후의 것입니다.",
    ownVideo: "저희 동영상에 달린 댓글을 센 것입니다.",
    rustyFilesPlatforms:
      "후기 92건 중 35건은 Windows 사용자가, 1건은 Windows와 Mac에서 모두 RustyFiles를 써 본 사용자가 작성했습니다. 나머지 56건은 운영체제를 밝히지 않아 Mac 버전에 대한 정보는 거의 없습니다.",
    trackerVerdicts:
      "이 보고의 대부분은 프로젝트 자체 GitHub 트래커에서 가져온 것으로, 그곳에는 주로 문제가 있는 사람들이 찾아옵니다. 전체 평가가 없는 충돌 및 버그 보고는 세지 않습니다.",
    trackerEarly:
      "이 보고의 대부분은 프로젝트 자체 GitHub 트래커에서 가져온 것으로, 그곳에는 주로 문제가 있는 사람들이 찾아옵니다. 전체 평가가 없는 충돌 및 버그 보고는 세지 않습니다. 초기 버전(주로 0.1~0.4)에 대한 2026년 11월과 12월의 보고입니다.",
    noneFound: "등급을 매길 수 있는 실제 사용 후기를 찾지 못했습니다.",
    designSearch:
      "Agent-Native 팀 외부에서 직접 사용한 최근 후기는 찾지 못했습니다.",
    noReports: "이 표본에서 집계된 후기가 없습니다.",
    fewReports: "등급을 받으려면 {{reportsNeeded}}개의 후기가 필요합니다.",
  },
  demoVideo: {
    visualPlanningAria: "Agent-Native 시각적 계획 데모",
  },
  docBlocks: {
    blockLabel: "{{alias}} 블록",
    unknownBlockType: "알 수 없는 블록 유형",
  },
  theme: {
    light: "라이트",
    dark: "다크",
    toggle: "테마 전환",
    label: "테마: {{theme}}",
  },
  docs: {
    app: "앱",
    navigateAria: "문서 탐색",
    pages: "페이지",
    onThisPage: "이 페이지",
    copyMarkdown: "문서를 Markdown으로 복사",
    copiedMarkdown: "Markdown 복사됨",
    copyMarkdownError: "Markdown을 복사할 수 없음",
    previous: "이전",
    next: "다음",
    draftLabel: "초안",
    draftDescription:
      "이 페이지는 작업 중입니다. 게시 전까지 콘텐츠가 불완전하거나 변경될 수 있습니다.",
    translationLabel: "기계 번역",
    translationDescription:
      "이 페이지는 자동으로 번역되었으며 내용이 완전히 정확하지 않을 수 있습니다.",
    translationViewOriginal: "영어 원문 보기",
  },
  search: {
    dialogLabel: "검색",
    placeholder: "검색…",
    empty: "앱, 모드 및 문서 검색",
    loading: "문서 검색 중…",
    toggleChatSidebar: "채팅 사이드바 전환",
    loadError: "검색을 불러오지 못했습니다. 다시 시도해 주세요.",
    retry: "다시 시도",
    noResults: "“{{query}}”에 대한 결과가 없습니다",
    browseAllDocs: "모든 문서 보기",
    navigate: "이동",
    open: "열기",
    close: "닫기",
  },
  agent: {
    emptyState: "Agent-Native에 대해 무엇이든 물어보세요",
    suggestionGettingStarted: "Agent-Native는 어떻게 시작하나요?",
    suggestionActions: "actions는 어떻게 동작하나요?",
    suggestionPolling: "폴링 동기화 모델을 설명해줘",
    suggestionDeploy: "프로덕션에 배포하려면?",
  },
  errors: {
    loadingLatest: "최신 버전을 불러오는 중...",
    notFoundTitle: "페이지를 찾을 수 없음",
    notFoundBody: "찾는 페이지가 없거나 이동되었습니다.",
    goHome: "홈으로",
    refresh: "페이지 새로고침",
    readDocs: "문서 읽기",
    genericTitle: "문제가 발생했습니다",
    genericBody: "예상치 못한 오류가 발생했습니다.",
    sendFeedback: "피드백 보내기",
    feedbackPlaceholder:
      "이 Docs 오류가 나타나기 전에 무슨 일이 있었는지 적어 주세요.",
    openGitHubIssue: "GitHub issue 열기",
  },
  home: {
    hero: {
      titleLine1: "agentic apps 를 위한",
      titleAccent: "framework",
      body: "앱과 에이전트 중 하나를 고를 필요가 없습니다. Agent-Native 앱은 둘 다입니다.",
      primaryCta: "app 사용해 보기",
      secondaryCta: "문서 읽기",
    },
    code: {
      quickStartComment: "명령 하나로 app 만들기",
      skillInstallComment:
        "이미 쓰는 coding agent 에 Agent-Native 계획 기능 추가",
      frameworkComment:
        "하나의 action 이 agent, UI, HTTP, MCP, A2A, CLI 를 구동합니다.",
      frameworkDescription: "로컬 app-agent loop 에서 hello 를 보냅니다.",
    },
    actionSurface: {
      eyebrow: "겉에 붙인 AI가 아니라 깊이 agentic",
      title: "하나의 action이 전체 표면을 엽니다",
      body: "작업을 한 번만 정의하세요. Agent-Native는 이를 UI action, agent 도구, HTTP endpoint, MCP/A2A 표면, CLI 명령, 권한 검사, 감사 기록으로 바꿉니다.",
      buildAction: "Action 만들기",
      benefits: {
        oneActionDefinition: {
          title: "하나의 action 정의",
          body: "UI, agent, HTTP, MCP, A2A, CLI가 모두 같은 작업을 호출합니다.",
        },
        scopedByDefault: {
          title: "기본 범위 지정",
          body: "Auth, 공유, 거버넌스, 감사 로그가 작업과 함께 적용됩니다.",
        },
        headedOrHeadless: {
          title: "Apps, automations, agents",
          body: "같은 operation을 chat, UI, scheduled jobs, queues, external agents, scripts에서 실행할 수 있습니다.",
        },
        contextRichInput: {
          title: "컨텍스트가 풍부한 입력",
          body: "채팅, 음성, skills, 지침, UI 상태가 같은 루프에 남습니다.",
        },
        openAgentProtocols: {
          title: "열린 agent 프로토콜",
          body: "A2A, MCP, MCP apps, 외부 agents는 프레임워크 수준의 기본 요소입니다.",
        },
        observableByDesign: {
          title: "설계부터 관측 가능",
          body: "Trace, eval, 피드백, 감사 기록으로 agent 작업을 확인할 수 있습니다.",
        },
      },
    },
    modules: {
      pageEyebrow: "모듈형 프레임워크",
      title: "agentic 앱을 위한 내장 모듈",
      body: "Agents가 처음부터 즉흥적으로 만들면 안 되는 프로덕션 부분을 사람이 검증한 조각으로 제공합니다. 그대로 쓰거나, 소스를 확인하거나, 앱에 다른 것이 필요할 때 교체하세요.",
      pageBody:
        "Agent-Native는 agents가 즉흥적으로 만들면 안 되는 프로덕션 작업을 위해 사람이 검증한 조각을 제공합니다. 그대로 쓰거나, 소스를 확인하거나, 제품에 맞게 교체하세요.",
      viewAll: "모든 모듈 보기",
      browseApps: "모듈로 만든 앱 보기",
      items: {
        autoStateSyncing: {
          title: "자동 상태 동기화",
          body: "Agent 변경이 UI를 업데이트하고, UI 상태도 별도 브리지 없이 agent에게 계속 보입니다.",
        },
        actions: {
          title: "작업 actions",
          body: "작업을 한 번 정의하고 UI, agent, HTTP, MCP, A2A, CLI에서 사용합니다.",
        },
        sqlStateOrm: {
          title: "PostgreSQL 상태와 ORM",
          body: "지속되는 앱 데이터, application state, migration, PostgreSQL/PGlite schema.",
        },
        dbAdmin: {
          title: "데이터베이스 관리",
          body: "Agent가 읽을 수 있는 schema, query 표면, migration, 별도 back office 없는 admin 도구.",
        },
        authGovernance: {
          title: "인증과 거버넌스",
          body: "로그인, 조직, multi-tenancy, 권한, 승인, 정책 hook.",
        },
        sharing: {
          title: "공유",
          body: "공유 링크, 범위 지정 접근, 공개 또는 비공개 리소스, 댓글, 리뷰 표면.",
        },
        realtimeCollaboration: {
          title: "실시간 협업",
          body: "다중 사용자 편집, 라이브 presence, optimistic UI, 서버 기반 조정.",
        },
        agentInteroperability: {
          title: "Agent 상호 운용성",
          body: "A2A, MCP, MCP apps, 외부 agents, harness agents, 앱 간 handoff.",
        },
        automationsQueues: {
          title: "자동화와 큐",
          body: "이벤트 기반 작업, 예약 작업, background runs, 신뢰할 수 있는 mutations.",
        },
        agentUiSurface: {
          title: "Agent UI 표면",
          body: "채팅, skills, 지침, generative UI, 음성 입력, agent가 볼 수 있는 컨텍스트.",
        },
        observability: {
          title: "관측성",
          body: "Trace, eval, 피드백, 실험, agents가 수행한 일을 증명하는 근거.",
        },
        workspaces: {
          title: "워크스페이스",
          body: "Composable agentic apps가 서로를 발견하고 A2A로 조정합니다.",
        },
        sourceOwnership: {
          title: "소스 소유권",
          body: "Docs와 source는 agents가 검사, 소유, eject, patch, 교체할 수 있는 곳에 있습니다.",
        },
        auditLogs: {
          title: "감사 로그",
          body: "사람과 agent 변경을 사용자가 접근 가능한 리소스 범위로 오래 기록합니다.",
        },
      },
    },
    framework: {
      title: "agent-native apps 를 위한 framework",
      body1:
        "Agent-Native 는 agentic applications를 만들기 위한 오픈소스 framework 입니다. Chat에서 시작하고, shared actions를 정의한 뒤, 같은 state를 중심으로 UI, jobs, 협업을 추가하세요.",
      body2:
        "로컬 PGlite 또는 호스팅 PostgreSQL과 호스팅 제공자, 모델 스택, app 코드를 사용하세요.",
      cta: "framework 가이드 읽기",
      primitives: {
        actions: {
          title: "작업",
          description:
            "작업을 한 번만 정의하세요. agent, UI, API, MCP, A2A 에서 사용할 수 있습니다.",
        },
        sharedState: {
          title: "공유 상태",
          description:
            "PostgreSQL/PGlite로 뒷받침되는 app state가 사람, agents, sessions를 동기화된 상태로 유지합니다.",
        },
        agentRuntime: {
          title: "agent runtime",
          description:
            "app-agent loop, tools, skills, memory, jobs, observability 가 함께 제공됩니다.",
        },
        postgresSpecific: {
          title: "PostgreSQL 전용",
          description:
            "프레임워크의 PostgreSQL 스키마 도우미를 로컬 PGlite 또는 Nitro 호환 호스트의 호스팅 Postgres와 함께 사용하세요.",
        },
      },
    },
    templates: {
      title: "Agent-Native app 사용해 보기",
      eyebrow: "작동하는 app에서 시작하고 agent가 발전시키게 하세요.",
      cta: "apps 보기",
    },
    skills: {
      title: "skill 로 사용해 보기",
      body: "명령 하나로 Claude Code, Codex, Cursor, Pi, OpenCode, VS Code 에 시각적 계획과 PR recaps 를 추가하세요.",
      planBody:
        "코드 변경 전에 다이어그램, 와이어프레임, 파일 맵, 댓글이 포함된 검토 가능한 plans 를 만듭니다.",
      recapBody:
        "reviewers 가 원시 줄을 보기 전에 전체 형태를 볼 수 있도록 PR 또는 diff 를 시각적으로 요약합니다.",
      cta: "Skills Guide 살펴보기",
    },
    connected: {
      title: "agents 와 UI 가 완전히 연결됨",
      body: "agent 와 UI 는 같은 시스템의 동등한 구성원입니다. 모든 action 은 양방향으로 작동합니다. 클릭하거나 요청하세요.",
      tabs: {
        agentSees: {
          title: "agent 는 모든 것을 봅니다",
          description:
            "애플리케이션의 모든 UI, 모든 데이터, 모든 상태를 읽고 업데이트할 수 있습니다.",
        },
        uiTalks: {
          title: "UI 가 agent 와 대화합니다",
          description:
            "버튼, 폼, workflows 는 구조화된 콘텐츠를 agent 로 보내며, skills, rules, instructions 를 포함한 모든 안내 흐름이 agent 를 거치게 합니다.",
        },
        agentUpdates: {
          title: "agent 가 자기 코드를 업데이트합니다",
          description:
            "app 자체를 수정해 features 와 기능을 바꿀 수 있습니다. 당신의 tools 는 시간이 지날수록 더 좋아집니다.",
        },
        everything: {
          title: "모든 것이 양방향으로 작동합니다",
          description:
            "UI 에서 사용할 수 있는 모든 action 은 agent 도 사용할 수 있습니다. 클릭해서 하거나 agent 에게 요청할 수 있습니다.",
        },
      },
    },
    comparison: {
      titleLine1: "앱과 agent 중 하나를 고르지 마세요.",
      titleAccent: "agent-native apps 는 둘 다입니다.",
      columns: {
        saas: "SaaS 도구",
        agents: "원시 AI 에이전트",
        internal: "내부 도구",
        native: "Agent-Native App",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "맞춤화",
        ownership: "소유권",
      },
      cells: {
        polishedButRigid: "세련됐지만 경직됨",
        none: "없음",
        mixedQuality: "품질이 들쭉날쭉",
        fullUi: "전체 UI, 맞춤 설정 후 바로 사용",
        boltedOn: "덧붙임",
        powerful: "강력함",
        shallowlyConnected: "얕게 연결됨",
        agentFirst: "Agent-first, 통합됨",
        cant: "불가",
        instructionsAndSkills: "instructions 및 skills",
        fullHighMaintenance: "완전하지만 유지보수 부담 큼",
        agentModifies: "Agent 가 app 을 수정",
        rented: "임대됨",
        somewhatYours: "일부는 내 것",
        youOwnCode: "코드를 직접 소유",
      },
    },
    quickStart: {
      title: "명령으로 시작",
      body: "명령 하나가 actions, durable threads, PGlite로 뒷받침되는 chat-first 로컬 app을 만듭니다. 아직 브라우저 UI가 필요 없는 automation-first workflow에만 `--headless`를 사용하세요.",
    },
    finalCta: {
      title: "agentic era 를 위해 구축된 소프트웨어",
      body: "명령 또는 durable action 에서 시작해 app-agent loop 를 거치고, 작업을 다시 쓰지 않고 UI, jobs, 협업으로 키우세요. 오픈소스. Cloneable SaaS. 당신의 것입니다.",
      primaryCta: "app 사용해 보기",
      secondaryCta: "문서 읽기",
      githubCta: "GitHub 에서 보기",
    },
    batteries: {
      titleLine1: "필수 기능 포함,",
      titleLine2: "실전 검증 완료",
      body: "빈 프롬프트와 즉흥적인 코드에서 시작하는 대신, Agent-Native는 실제 소프트웨어를 만드는 데 필요한 검증된 구성 요소와 모범 사례를 에이전트에 제공합니다.",
      browseToolkits: "툴킷 둘러보기",
    },
    featureCloud: {
      notifications: "알림",
      recurringJobs: "반복 작업",
      actions: "작업",
      agentTeams: "에이전트 팀",
      monorepos: "모노레포스",
      permissions: "권한",
      rbac: "RBAC",
      organizations: "조직",
      workspaceSecrets: "워크스페이스 시크릿",
      docsSearch: "문서 검색",
      sourceSearch: "소스 검색",
      contextAwareness: "컨텍스트 인식",
      observability: "관측성",
      realtimeSync: "실시간 동기화",
      sqlState: "SQL 상태",
      multiTenancy: "다중 테넌시",
      dataLoaders: "데이터 로더",
      liveQueries: "실시간 쿼리",
      agentInstructions: "상담원 지침",
      providerGrants: "공급자 보조금",
      comments: "댓글",
      reviewLinks: "링크 검토",
      privacyControls: "개인 정보 보호 제어",
      skills: "기술",
      security: "보안",
      auditLogs: "감사 로그",
      workspaces: "작업공간",
      voiceInput: "음성 입력",
      mcpApps: "MCP 앱",
      generativeUi: "생성형 UI",
      toolCalls: "도구 호출",
      agentSidebar: "상담원 사이드바",
      sharedActions: "공유 작업",
      uiSurfaces: "UI 표면",
      i18n: "i18n",
      mcpAuth: "MCP 인증",
      battleTestedComponents: "실전 검증 컴포넌트",
      mcpA2a: "MCP + A2A",
      externalAgents: "외부 에이전트",
      a2aHandoffs: "A2A 핸드오프",
      humanHandoff: "인간 핸드오프",
      agentContext: "상담원 컨텍스트",
      durableResume: "내구성 있는 재개",
      extensions: "확장",
      sharingPrivacy: "공유 및 개인정보 보호",
      realTimeCollaboration: "실시간 협업",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "MCP 서버",
      scopedAccess: "범위가 지정된 액세스",
      dbAdapters: "DB 어댑터",
      auth: "인증",
      approvals: "승인",
      automations: "자동화",
      governance: "거버넌스",
      jobs: "채용정보",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "백그라운드 실행",
      rateLimits: "비율 제한",
      queues: "대기열",
      cronSchedules: "크론 일정",
      analytics: "분석",
      experiments: "실험",
      feedbackLoops: "피드백 루프",
      fileUploads: "파일 업로드",
      evals: "평가",
      templates: "앱",
      providerApis: "제공자 APIs",
      agentWebSurfaces: "에이전트 웹 표면",
      templateSkills: "앱 스킬",
      oneClickForks: "원클릭 앱 생성",
      localFileMode: "로컬 파일 모드",
      memory: "메모리",
      webhooks: "웹훅",
      http: "HTTP",
      selfEditingCode: "자체 편집 코드",
      cli: "CLI",
      crossAppSso: "교차 앱 SSO",
      schemaMigrations: "스키마 마이그레이션",
      hostedDeploys: "호스팅된 배포",
      environmentSetup: "환경설정",
      oauthCallbacks: "OAuth 콜백",
      exports: "수출",
      dashboards: "대시보드",
    },
  },
  common: {
    copied: "복사됨",
    copyFailed: "복사하지 못했습니다",
    copyCommand: "복사 명령",
    copyCode: "코드 복사",
    tryIt: "사용해 보기",
    customizeIt: "맞춤 설정",
    editOnline: "온라인에서 편집",
    runLocally: "로컬에서 실행",
    viewDocs: "문서 보기",
    source: "소스",
    readDocs: "문서 읽기",
    signIn: "로그인",
    tryTemplateFree: "{{name}} 무료로 사용해 보기",
    designForFree: "무료로 디자인하기",
    recordForFree: "무료로 녹화하기",
    getStarted: "시작하기",
    freeAndOpenSource: "100% 무료 • 오픈 소스",
    viewAllApps: "모든 앱 보기",
  },
  homepage: {
    apps: {
      title: "Agent-Native로 만든 앱",
      compare: "Next.js, Remix, Astro와 비교",
    },
    hero: {
      title: "모든 사용자에게 맞춰지는 앱을 위한 프레임워크",
      bodyLine1:
        "모드로 누구나 앱의 어떤 부분이든 자신에게 맞게 바꿀 수 있습니다.",
      bodyLine2: "원하는 LLM을 사용하고 어디에나 배포하세요.",
      tryAnApp: "앱 사용해 보기",
    },
    install: {
      copyCommand: "설치 명령 복사",
    },
    mods: {
      title: "모드로 무엇이든 나에게 맞게",
      body: "앱 코드를 공유하면 누구나 앱의 모습과 배치를 바꾸고, 미처 생각하지 못한 기능을 추가할 수 있습니다. 원하는 것을 AI 에이전트에게 설명하거나 다른 사람이 만든 모드를 추가하면 됩니다. 모드는 앱의 코드 자체를 바꾸므로 어떤 부분이든 바꿀 수 있습니다.",
      link: "모드 만드는 방법",
      original: "원래 캘린더 앱",
      versions: {
        family: "가족을 위한 캘린더",
        freelancer: "프리랜서를 위한 캘린더",
        day: "하루씩 보는 캘린더",
      },
    },
    actions: {
      title: "하나의 Action이 모든 표면을 구동합니다",
      bodyLine1: "defineAction()으로 기능을 한 번만 정의하세요.",
      bodyLine2:
        "에이전트, UI, HTTP 클라이언트와 통합 기능이 모두 같은 코드를 호출합니다.",
      diagramAlt:
        "하나의 Action이 UI, MCP, 에이전트 채팅, A2A, HTTP API, CLI를 구동합니다",
    },
    builtIn: {
      title: "에이전트에 필요한 모든 것",
      body: "UI, 컨텍스트, 데이터, 권한, 인프라가 이미 연결되어 있습니다.",
      pillars: {
        screens: {
          title: "완전한 앱 UI",
          body: "사용자에게 탐색, 편집, 검토에 익숙한 화면을 제공합니다.",
        },
        agentChat: {
          title: "내장된 에이전트 채팅",
          body: "같은 UI에서 작업을 위임하고, 질문하고, 결과를 검토할 수 있습니다.",
        },
        sharedState: {
          title: "공유 애플리케이션 상태",
          body: "에이전트가 사용자가 무엇을 보고, 선택하고, 편집하는지 알고 있습니다.",
        },
        sharedSql: {
          title: "공유 PostgreSQL 데이터",
          body: "사용자와 에이전트가 동일한 신뢰 출처를 읽고 업데이트합니다.",
        },
        skillsMemory: {
          title: "스킬과 메모리",
          body: "에이전트에게 재사용 가능한 전문성과 지속적인 컨텍스트를 제공합니다.",
        },
        automations: {
          title: "자동화",
          body: "일정이나 이벤트에 따라 에이전트 작업을 자동으로 실행합니다.",
        },
        agentTeams: {
          title: "에이전트 팀",
          body: "같은 워크스페이스 또는 연결된 에이전트 간에 전문 에이전트에게 작업을 위임합니다.",
        },
        auth: {
          title: "인증과 조직",
          body: "로그인, 사용자 계정, 조직 멤버십이 기본으로 포함되어 있습니다.",
        },
        sharing: {
          title: "공유와 권한",
          body: "공유한 항목을 누가 보고, 댓글을 달고, 편집하고, 관리할 수 있는지 제어합니다.",
        },
      },
    },
    stack: {
      title: "나만의 스택을 가져오세요",
      body: "Agent-Native는 오픈 소스 TypeScript입니다. 모델, PostgreSQL 데이터베이스, 호스팅을 선택하고 애플리케이션 코드를 자신의 저장소에 보관하세요.",
      integrations: "모든 통합 보기",
    },
    showcase: {
      scrollLeft: "앱 왼쪽으로 스크롤",
      scrollRight: "앱 오른쪽으로 스크롤",
    },
    bottomCta: {
      title: "첫 앱을 만들어 보세요",
      body: "에이전트와 UI가 동일한 기능을 공유합니다. 원하는 LLM을 사용해 어디에나 배포하세요.",
    },
    footer: {
      tagline: "한 사람 한 사람에게 맞춰지는 앱.",
      framework: "프레임워크",
      resources: "리소스",
      community: "커뮤니티",
      company: "회사",
      overview: "개요",
      docs: "문서",
      download: "다운로드",
      apps: "앱",
      privacyPolicy: "개인정보 처리방침",
      saasTerms: "SaaS 약관",
      legalResources: "법률 리소스",
    },
  },
  gettingStarted: {
    tabs: {
      label: "빌드 방식 선택",
      local: "로컬에서 빌드",
      localDescription: "CLI를 사용해 컴퓨터에서 빌드합니다.",
      cloud: "클라우드에서 빌드",
      cloudDescription: "Builder.io를 사용해 브라우저에서 빌드합니다.",
    },
    cloud: {
      intro:
        "아무것도 설치하지 않고 동일한 앱을 빌드할 수 있습니다. 원하는 것을 설명하면 Builder가 호스팅하는 워크스페이스에서 에이전트가 코드를 작성하고 실행합니다.",
      stepOneTitle: "Builder 계정 만들기",
      stepOneBody:
        "Builder 계정으로 브라우저에서 빌드합니다. API 키를 직접 준비하지 않아도 무료로 시작할 수 있습니다.",
      stepTwoTitle: "프롬프트해 보세요",
      stepTwoBody:
        "만들고 싶은 것을 자연어로 설명하면 에이전트가 대신 만들어 줍니다.",
      stepThreeTitle: "배포",
      stepThreeBody:
        "준비가 되면 Builder에서 한 번의 클릭으로 에이전트와 UI를 배포하세요.",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "메일",
        description: "기존 Gmail 받은편지함에서 메일을 읽고 답장하세요.",
      },
      calendar: {
        name: "캘린더",
        description: "사용 중인 Google Calendar와 동기화하세요.",
      },
      content: {
        name: "문서",
        description: "Notion 워크스페이스의 페이지를 동기화하세요.",
      },
      "team-chat": {
        name: "팀 채팅",
        description: "팀의 Slack 워크스페이스를 연결하세요.",
      },
      design: {
        name: "디자인",
        description: "아이디어를 인터랙티브 프로토타입으로 만들어 보세요.",
      },
      clips: {
        name: "클립",
        description: "화면을 녹화하고 사용 방법을 공유하세요.",
      },
    },
    title: "귀하가 소유한 오픈 소스 에이전트 기반 앱",
    eyebrow: "작동하는 app에서 시작하고 agent가 발전시키게 하세요.",
    body: "모든 것을 맞춤 설정할 수 있습니다.",
    firstPartyTitle: "Agent-Native가 만든 앱",
    downloadDesktopApp: "데스크톱 앱 다운로드",
    legacyApps: "이전 앱",
    community:
      "빈 앱에서 시작하고 싶다면 프레임워크 가이드로 처음부터 시작하세요.",
    createYourOwn: "처음부터 시작",
    communityTitle: "커뮤니티 앱",
    communityDescription:
      "작성자가 관리하는 앱을 찾아보세요. 호스팅 버전이 있으면 사용해 보고, 소스 코드를 확인해 직접 맞춤 설정할 수 있습니다.",
    submitCommunityTemplate: "앱 제출",
    communityEmpty:
      "커뮤니티 등록을 받고 있습니다. 명확한 목적의 Agent-Native 앱을 게시하고 카탈로그에 제출하세요.",
    publishGuide: "게시 가이드 읽기",
    communityTrust:
      "커뮤니티 앱은 타사 코드입니다. 실행하기 전에 소스 코드, 라이선스, 종속성 및 설치 스크립트를 검토하세요.",
    copyCommunityInstallCommand: "설치 명령 복사",
    viewRepository: "저장소 보기",
    tryCommunityDemo: "데모 사용해 보기",
    customizeDescription: "이 앱을 시작점으로 사용하세요.",
    customizeOnline: "온라인",
    customizeOnlineBadge: "대기자 명단 등록",
    customizeLocally: "로컬",
    newerAppNote:
      "데스크톱 앱에서는 이 템플릿과 별개인 최신 버전의 {{name}}이(가) 열립니다.",
    communityNew: "새 앱",
    communityComingSoon: "곧 공개",
    communityGithubStars: "GitHub 별 {{count}}개",
    tryCommunityApp: "앱 사용해 보기",
    viewCommunitySource: "소스 코드 보기",
    communityEyebrow: "커뮤니티 앱",
    communityScreenshots: "스크린샷",
    previousScreenshot: "이전 스크린샷",
    nextScreenshot: "다음 스크린샷",
    communityNoScreenshots: "검토 후 여기에 스크린샷이 표시됩니다.",
    communityScreenshotAlt: "{{name}} 스크린샷 {{index}}",
    communityNoHostedVersion:
      "호스팅 버전이 곧 제공됩니다. 소스 링크에서 개발 상황을 확인하세요.",
    communitySubmissionTitle: "커뮤니티 앱 공유",
    communitySubmissionDescription:
      "앱을 찾을 수 있는 곳과 기능을 알려 주세요. 목록에 게시하기 전에 내용을 검토합니다.",
    communitySubmissionName: "앱 이름",
    communitySubmissionNamePlaceholder: "고객 지원 허브",
    communitySubmissionUrl: "앱 URL",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "설명",
    communitySubmissionDescriptionPlaceholder:
      "앱은 무엇을 하며 누구를 위한 것인가요?",
    communitySubmissionRepository: "GitHub 저장소 (선택 사항)",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "스크린샷 (선택 사항)",
    communitySubmissionScreenshotsPlaceholder: "여기에 최대 5개의 이미지 드롭",
    communitySubmissionScreenshotDropHint: "PNG, JPG 또는 WebP. 각 1.5MB 이하.",
    communitySubmissionScreenshotSlot: "스크린샷 {{index}}",
    communitySubmissionScreenshotsAdd: "스크린샷 추가",
    communitySubmissionScreenshotsCount: "{{count}} / 5개 선택됨",
    communitySubmissionScreenshotRemove: "스크린샷 {{index}} 제거",
    communitySubmissionSubmit: "앱 제출",
    communitySubmissionReady: "감사합니다. 게시하기 전에 앱을 검토하겠습니다.",
    communitySubmissionNameError: "앱 이름을 입력하세요.",
    communitySubmissionDescriptionError: "간단한 설명을 추가하세요.",
    communitySubmissionUrlError:
      "example.com과 같은 유효한 앱 링크를 입력하세요.",
    communitySubmissionRepositoryError: "GitHub 저장소 링크를 입력하세요.",
    communitySubmissionScreenshotsError:
      "PNG, JPG 또는 WebP 이미지를 사용하세요. 각 1.5MB 이하, 최대 5개입니다.",
    communitySubmissionSubmitError:
      "지금 제출할 수 없습니다. 강조 표시된 필드를 확인하고 다시 시도하세요.",
    communitySubmissionSubmitting: "제출 중…",
  },
  buildFromScratch: {
    title: "처음부터 만들기",
    description:
      "프레임워크 가이드로 시작하거나 Builder.io의 클라우드 코딩 에이전트로 온라인에서 빌드하세요.",
    readDocs: "문서 읽기",
    buildOnline: "온라인에서 빌드",
    popoverTitle: "브라우저에서 빌드",
    popoverBody:
      "Builder.io를 사용해 클라우드에서 agent-native 앱을 빠르게 생성하세요.",
    waitlistBody:
      "Builder.io는 클라우드에서 agent-native 앱을 만들고 맞춤화할 수 있습니다 — actions, auth, SQL state, agent chat 포함. 얼리 액세스 대기자 명단에 참여하세요.",
    emailLabel: "이메일",
    emailPlaceholder: "you@company.com",
    joinWaitlist: "대기자 명단 참여",
    joining: "참여 중…",
    joined:
      "대기자 명단에 등록되었습니다. 온라인 빌드 액세스가 열리면 이메일로 알려드릴게요.",
    invalidEmail: "유효한 이메일 주소를 입력하세요.",
    submitError: "대기자 명단에 참여하지 못했습니다. 다시 시도하세요.",
    waitlistUnavailable:
      "이 환경에서는 아직 대기자 명단에 등록할 수 없습니다. 대신 호스팅된 문서 사이트에서 시도해 보세요.",
    launchBuilder: "Builder 실행",
    newAppPrompt: "새 Agent-Native 앱을 만들어 주세요.",
    customizeTemplatePrompt:
      "내 작업 방식에 맞게 Agent-Native {{template}} 템플릿을 맞춤 설정해 주세요.",
  },
  templateCard: {
    pasteIntoTerminal: "터미널에 붙여넣으세요.",
    newToCli: "CLI을 처음 사용하시나요?",
    screenshotAlt: "{{name}} 앱 스크린샷",
  },
  templateDetail: {
    allTemplates: "모든 앱",
    notFoundMetaTitle: "앱을 찾을 수 없음 — Agent-Native",
    notFoundTitle: "앱을 찾을 수 없습니다.",
    notFoundBody: "사용 가능한 앱을 찾으려면 앱 카탈로그를 탐색하세요.",
    badge: "Agent-Native {{name}}",
    title: "{{name}} 앱",
  },
  templates: {
    clips: {
      replaces: "Loom, Granola, Wisprflow를 대체하거나 보강",
      description:
        "화면, 회의, 음성 메모를 기록해 에이전트가 상황을 이해하고 필요한 조치를 취하게 합니다.",
    },
    plan: {
      replaces: "Codex, Claude Code 및 코딩 에이전트를 위한 시각적 계획 모드",
      description:
        "시각적 계획을 app-backed skill로 설치합니다. 코딩 에이전트는 다이어그램, 와이어프레임, 프로토타입, 주석, 댓글, 공유 가능한 리뷰 링크가 포함된 구조화된 계획을 열 수 있습니다.",
    },
    design: {
      replaces: "Agent-Native Design 스튜디오",
      description:
        "프롬프트를 디자인 시스템에 맞는 대화형 디자인으로 바꾸고, 에이전트가 피드백으로 각 화면을 다듬습니다.",
    },
    content: {
      replaces:
        "MDX, Notion, Google Docs에 대해 Obsidian을 대체하거나 확장합니다.",
      description:
        "문서를 다루면서 에이전트가 당신의 문체로 초안을 작성하고, 대화형 콘텐츠를 만들고, 사이트에 게시합니다.",
    },
    slides: {
      replaces: "Google Slides, Pitch을 대체하거나 확장합니다.",
      description:
        "프롬프트나 기존 슬라이드에서 브랜드에 맞는 편집 가능한 프레젠테이션을 만들고, 에이전트가 제작, 편집, 개선합니다.",
    },
    analytics: {
      replaces: "Amplitude 및 FullStory에 대한 오픈 소스 대안",
      description:
        "데이터를 연결해 에이전트가 쉬운 말로 질문에 답하고 결과를 차트와 대시보드로 만듭니다.",
    },
    mail: {
      replaces: "Superhuman, Gmail을 대체하거나 확장합니다.",
      description:
        "키보드 중심의 받은편지함에서 에이전트가 메일 우선순위를 정하고, 답장을 작성하고, 대화를 요약하며, 후속 조치를 합니다.",
    },
    forms: {
      replaces: "Typeform, Google Forms을 대체하거나 확장합니다.",
      description:
        "에이전트 기반 양식 작성기. 프롬프트에서 양식을 생성하고, 필드를 시각적으로 또는 대화식으로 편집하고, 제출물을 Slack, Discord, Google Sheets 또는 웹훅으로 보냅니다.",
    },
    assets: {
      replaces:
        "DAMs, 브랜드 자산 라이브러리 및 AI 미디어 생성기를 대체하거나 강화합니다.",
      description:
        "브랜드 가이드라인, 이미지, 동영상의 공유 라이브러리를 에이전트에게 제공해 앱에서 브랜드에 맞는 미디어를 만들고 선택하게 합니다.",
    },
    calendar: {
      replaces: "Google Calendar, Calendly을 대체하거나 확장합니다.",
      description:
        "여러 Google Calendar를 모아 에이전트가 빈 시간을 찾고, 일정을 잡거나 변경하며, 예약을 관리합니다.",
    },
    dispatch: {
      replaces: "에이전트 기반 앱의 임무 제어",
      description:
        "스택의 모든 에이전트에 대한 중앙 집중식 메시징 및 관리. Slack, Telegram 또는 웹을 통해 에이전트와 대화하세요. A2A를 통해 작업을 라우팅하고, 메모리를 보유하고, 작업을 승인하고, 앱 전체에 위임할 수 있습니다.",
    },
    chat: {
      replaces: "자신의 에이전트를 위한 최소한의 ChatGPT 스타일 앱",
      description:
        "Chat-내구성 있는 스레드, 표준 사이드바, 작업, 인증, 라이브 동기화 및 화면을 추가하거나 자체 에이전트 백엔드를 연결하기 위한 깔끔한 경로를 갖춘 첫 번째 앱 스캐폴드입니다.",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "자주 묻는 질문",
      title: "자주 묻는 질문에 답해드립니다",
    },
    analytics: {
      s001: "Analytics 템플릿 스크린샷",
      s002: "데이터 커넥터",
      s003: "차트 종류",
      s004: "쿼리 탐색기",
      s005: "자연어",
      s006: "모든 템플릿",
      s007Primary: "Amplitude 및 FullStory에 대한",
      s007Secondary: "오픈 소스 대안",
      s008: "모든 데이터 소스를 연결하고, 차트에 대한 메시지를 표시하고, 재사용 가능한 대시보드를 구축하세요. AI 에이전트는 SQL을 작성합니다.",
      s009: "사용해 보기",
      s010: "당신이 할 수 있는 일",
      s011: "분석 스택을 교체하는 데 필요한 모든 것.",
      s012: "자연어 쿼리",
      s013: "쉬운 영어로 물어보세요. 에이전트는 SQL을 작성하고 차트를 작성합니다.",
      s014: "재사용 가능한 대시보드",
      s015: "날짜 제어, 하위 보기 및 크기 조정 가능한 패널이 포함된 영구 대시보드입니다.",
      s016: "기록, 행 수 및 공유 가능한 URL을 통해 직접 BigQuery 액세스합니다.",
      s017: "자기 개선",
      s018: "The agent modifies the app itself. Need a new chart type? 그냥 물어보세요.",
      s019: "모든 것을 연결하세요",
      s020: "인기 있는 서비스를 위한 여러 내장 커넥터. 에이전트는 요청 시 새 항목을 작성합니다.",
      s021: "CRM 및 수익",
      s022: "공학",
      s023: "GitHub, Jira, Sentry — PR, 티켓, 스프린트 및 오류 추적.",
      s024: "인프라",
      s025: "커뮤니케이션",
      s026: "Content 및 SEO",
      s027: "커뮤니티",
      s028: "생활자료사전",
      s029: "쿼리 템플릿, 조인 패턴, 알려진 문제 및 업데이트 빈도가 포함된 측정항목 정의입니다. 커뮤니티 기반 검증을 통해 Notion에서 동기화되었습니다.",
      s030: "모든 지표에 대한 쿼리 템플릿 및 예제 출력",
      s031: "검토자 승인을 통한 신뢰 채점 및 검증",
      s032: "AI 기반 측정항목 제안 및 검색",
      s033: "데이터 지연, 종속성 및 유효한 날짜 범위가 문서화되었습니다.",
      s034: "주간 활성 사용자",
      s035: "매일",
      s036: "약 2시간",
      s037: "내부 @company 이메일 제외",
      s038: "검증됨 ✓",
      s039: "비교 방법",
      s040: "대시보드 UI",
      s041: "응, 딱딱해",
      s042: "No",
      s043: "예, 완전히 맞춤설정 가능",
      s044: "제한적",
      s045: "예, 일시적입니다.",
      s046: "예, 영구 차트",
      s047: "내장 SDKs",
      s048: "수동 업로드",
      s049: "다중 소스 + 사용자 정의",
      s050: "데이터 사전",
      s051: "기본",
      s052: "컨텍스트가 포함된 전체 측정항목",
      s053: "맞춤화",
      s054: "구성만",
      s055: "프롬프트만",
      s056: "전체 소스 코드",
      s057: "가격",
      s058: "좌석별, 이벤트별",
      s059: "구독",
      s060: "무료 및 오픈 소스",
      s061: "몇 분 안에 시작하세요",
      s062: "템플릿에서 시작하고, 데이터를 연결하고, 대시보드 구축을 시작하세요.",
      s063: "문서 읽기",
      s064: "모든 템플릿 보기",
      heroEyebrow: "Analytics",
      heroTitle: "질문하세요. 차트, 쿼리, 컨텍스트를 가져옵니다.",
      heroDescription:
        "창고, 제품, 수익 데이터를 하나로 통합하세요. 에이전트는 지표 정의를 확인하고 SQL을 작성하며 답변을 재사용 가능한 대시보드로 전환합니다.",
      heroCta: "데이터 살펴보기",
      useCasesHeading: "측정항목에서 세션까지 신호를 따르세요.",
      useCasesBody:
        "각 결과 옆에 추론을 유지한 다음 차트를 대시보드나 세션 조사로 가져갑니다.",
      useCase1Title: "활성화 변경 설명",
      useCase1Body:
        "대화에서 집단과 채널을 비교하세요. 에이전트는 문서화된 측정항목 정의를 사용하고 쿼리를 작성하며 변경 이면의 증거를 보여줍니다.",
      useCase2Title: "생활 수익 리뷰 작성",
      useCase2Body:
        "상담원에게 청구, CRM 또는 창고 지표를 대시보드에 결합하도록 요청하세요. 다음 검토를 위해 필터와 패널이 유지됩니다.",
      useCase3Title: "실제 세션에 대한 측정항목 추적",
      useCase3Body:
        "급증 또는 오류에서 그 뒤의 세션으로 이동합니다. 콘솔과 네트워크 활동을 검사한 다음 에이전트와 임시 진단 컨텍스트를 공유합니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "조회, 시각화, 탐색에 필요한 모든 것",
      feature1Title: "연결된 데이터 전반에 걸쳐 질문",
      feature1Body:
        "창고, 제품, 수익원 전반에 걸쳐 질문하세요. 상담원은 답변을 차트로 변환하고 후속 분석을 지원합니다.",
      feature2Title: "상담원이 편집할 수 있는 대시보드",
      feature2Body:
        "상담원에게 패널, 필터, 분류를 추가하거나 모양을 변경하도록 합니다. 변경 사항은 팀이 공유할 수 있는 재사용 가능한 대시보드에 유지됩니다.",
      feature3Title: "표시되는 SQL 및 측정항목 컨텍스트",
      feature3Body:
        "결과 뒤의 쿼리와 이를 작성하는 데 사용된 측정항목 정의를 검사하세요. 더 많은 제어가 필요할 때 SQL을 개선하세요.",
      feature4Title: "데이터 소스를 위한 단일 작업 공간",
      feature4Body:
        "BigQuery, GA4, 제품 분석, HubSpot 및 Stripe을 연결한 다음 동일한 앱에서 허용되는 데이터를 탐색하세요.",
      feature5Title: "상담원이 따르는 정의",
      feature5Body:
        "지표 규칙, 조인, 예 및 알려진 문제를 문서화합니다. Analytics는 쿼리를 작성할 때 에이전트에 해당 컨텍스트를 제공합니다.",
      feature6Title: "진단을 통한 세션 재생",
      feature6Body:
        "오류에서 콘솔 및 네트워크 이벤트가 표시된 기록으로 이동합니다. 상담원 지원 조사를 위한 임시 진단 링크를 공유합니다.",
      finalCtaHeading: "데이터에 대한 질문으로 시작하세요",
      finalCtaBody:
        "소스를 연결하고 AI 에이전트에게 첫 번째 차트를 요청하세요.",
      finalCtaButton: "데이터 살펴보기",
      faq: {
        question1: "Agent-Native Analytics는 무엇인가요?",
        answer1:
          "Agent-Native Analytics는 무료 오픈소스 AI 분석 도구입니다. 연결된 데이터에 관해 AI 에이전트에게 질문하고, 쿼리를 살펴보고, 재사용 가능한 대시보드를 만들 수 있습니다. 세션 리플레이, 오류 추적, 가동 시간 모니터링도 포함되어 있습니다.",
        question2: "Analytics를 사용하려면 SQL을 알아야 하나요?",
        answer2:
          "일반적인 언어로 질문하고 AI 에이전트가 쿼리를 작성하도록 할 수 있습니다. BigQuery의 경우 Explorer에서 테이블, 지표, 필터를 선택해 차트를 만들 수도 있습니다. 확인용으로 SQL은 항상 제공되며, 데이터를 잘 아는 사람이 소스 연결이나 지표 정의를 도와야 할 수도 있습니다.",
        question3: "어떤 데이터 소스를 연결할 수 있나요?",
        answer3:
          "지원되는 소스로는 BigQuery, Google Analytics 4, Amplitude, Mixpanel, PostHog, HubSpot, Stripe가 있습니다. 각 소스에는 적절한 자격 증명이나 Analytics에 부여된 공유 워크스페이스 연결이 필요합니다. 얻을 수 있는 답변은 연결하는 데이터와 권한에 따라 달라집니다.",
        question4: "우리만의 지표 정의를 사용할 수 있나요?",
        answer4:
          "네. 데이터 사전을 사용해 정의, 테이블 및 열 이름, 쿼리 예시, 내부 계정 제외 같은 예외 사항을 문서화하세요. AI 에이전트는 쿼리를 작성할 때 이 정의를 활용할 수 있습니다. 비즈니스 지표를 확인할 때는 SQL과 결과를 검토하세요.",
        question5: "대시보드를 공유하고 보고서를 예약할 수 있나요?",
        answer5:
          "네. 뷰어, 편집자, 관리자 권한으로 팀원이나 조직과 대시보드를 공유할 수 있습니다. 현재 대시보드 결과가 담긴 이메일 보고서를 예약하거나, 추적하고 싶은 조건에 대한 알림을 설정할 수도 있습니다.",
      },
    },
    calendar: {
      s001: "Calendar 템플릿 스크린샷",
      heroEyebrow: "Calendar",
      heroTitle:
        "상담원과 함께 시간을 찾고, 회의를 예약하고, 하루를 조정하세요.",
      heroDescription:
        "캘린더는 Google 캘린더와 참석 여부 규칙을 함께 제공하므로 상담원이 공유된 공석을 찾고, 예약을 준비하고, 이벤트 업데이트를 도울 수 있습니다.",
      heroCta: "일정 관리 시작하기",
      useCasesHeading: "상담원이 일정 세부정보를 처리하도록 하세요.",
      useCasesBody:
        "캘린더 전체에서 실제 참석 가능 여부를 확인한 다음 회의를 만들거나 이동하기 전에 명확한 제안을 검토하세요.",
      useCase1Title: "예약 링크를 준비된 회의로 전환",
      useCase1Body:
        "근무 시간, 공지사항, 완충 시간을 존중하는 시간만 제공하세요. 필요한 세부 정보를 수집한 다음 방명록 작성 시 비디오 링크를 추가하세요.",
      useCase2Title: "누구나 만들 수 있는 슬롯 찾기",
      useCase2Body:
        "상담원에게 참석자의 한가함/바쁨 시간과 달력 오버레이를 비교해 달라고 요청하세요. 공유된 오프닝과 확인한 캘린더를 반환합니다.",
      useCase3Title: "스레드를 잃지 않고 일정을 변경하세요",
      useCase3Body:
        "나중에 시간을 요청하면 상담원이 참석자를 확인하고, 회의 세부정보를 보존하고, 검토를 위해 업데이트된 초대를 준비하도록 하세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "일정 관리, 예약, 변경에 필요한 모든 것",
      feature1Title: "자연어 스케줄링",
      feature1Body:
        "상담원에게 참석 가능 여부를 확인하고, 시간을 제안하고, 참석자 및 회의 세부정보가 포함된 일정을 만들거나 이동하도록 요청하세요.",
      feature2Title: "계정 간 가용성",
      feature2Body:
        "연결된 Google 캘린더를 함께 보고 읽기 전용 피드를 일정 컨텍스트로 포함합니다.",
      feature3Title: "섭취가 가능한 예약 페이지",
      feature3Body:
        "다양한 회의 유형에 대한 링크를 만들고, 기간과 예약 질문을 설정하고, 손님이 사용 가능한 시간대를 선택할 수 있도록 하세요.",
      feature4Title: "모든 슬롯을 형성하는 규칙",
      feature4Body:
        "권장 시간과 공개 시간이 귀하의 일정에 맞도록 근무 시간, 완충 시간, 공지 사항, 시간대, 예약 기간을 설정하세요.",
      feature5Title: "실제 다중 호스트 검사",
      feature5Body:
        "시간을 제안하기 전에 필수 공동 호스트를 추가하고 한가함/바쁨 시간을 확인하세요. 캘린더는 구성 시 공유 근무 시간 오버레이도 준수합니다.",
      feature6Title: "상담원이 관리하는 회의 후속 조치",
      feature6Body:
        "상담사가 이벤트 변경 사항과 업데이트된 초대를 준비할 때 Google Meet 또는 Zoom 세부정보를 첨부된 상태로 유지하세요.",
      finalCtaHeading: "다음 미팅을 캘린더에 등록하세요",
      finalCtaBody: "AI 에이전트로 시간을 찾거나 예약 링크를 보내세요.",
      finalCtaButton: "일정 관리 시작하기",
      s002: "Calendar 조회수",
      s003: "에이전트 작업",
      s004: "예약 링크 유형",
      s005: "모든 템플릿",
      s006Primary: "오픈 소스",
      s006Secondary: "Google Calendar 및 Calendly 대안",
      s007: "다중 계정 Google Calendar 동기화, 구성 가능한 가용성 및 사용자 정의 가능한 Calendly 스타일 예약 링크 — 귀하를 대신하여 예약하는 AI 에이전트.",
      s008: "사용해 보기",
      s009: "로그인하면 기본 Google ID만 사용되지만 Calendar 동기화를 연결하면 캘린더 액세스가 필요합니다. 일부 Workspace 관리자는 호스팅된 데모에 대한 승인이 필요할 수 있습니다. 자신의 Google OAuth 클라이언트를 사용하려면 로컬에서 실행하세요.",
      s010: "당신이 할 수 있는 일",
      s011: "달력과 일정 스택을 교체하는 데 필요한 모든 것.",
      s012: "다중 Calendar 보기",
      s013: "드래그 앤 드롭 이벤트 관리 기능을 갖춘 월별, 주별, 일별 보기.",
      s014: "자연어 스케줄링",
      s015: "상담원에게 시간대를 찾거나, 이벤트를 만들거나, 일정을 변경하라고 지시하세요. 나머지는 상담원이 처리합니다.",
      s016: "맞춤형 예약 링크",
      s017: "기간과 이용 가능 여부가 서로 다른 여러 Calendly 스타일 예약 페이지를 만듭니다. 방문자는 작동하는 슬롯을 선택합니다.",
      s018: "자기 개선",
      s019: "The agent modifies the app itself. Need a new view or booking flow? 그냥 물어보세요.",
      s020: "OAuth 2.0을 통해 여러 Google 계정을 연결합니다. 모든 캘린더에서 이벤트를 가져와 Google에 다시 동기화되는 이벤트를 만드세요.",
      s021: "자동 토큰 새로 고침 기능이 있는 다중 계정 OAuth 2.0",
      s022: "풀 기반 동기화 - 웹후크가 필요하지 않습니다.",
      s023: "Google의 이벤트 생성, 업데이트 및 삭제",
      s024: "누구나 귀하와 함께 시간을 예약할 수 있는 맞춤형 예약 링크를 만드세요. 예약 유형별로 구성 가능한 가용성 설정.",
      s025: "날짜 선택기 + 시간대 선택",
      s026: "귀하의 가용성과 기존 이벤트를 존중합니다.",
      s027: "방문자 정보 캡처 + 확인",
      s028: "에이전트 기반 예약",
      s029: "에이전트는 스크립트를 실행하여 캘린더를 동기화하고, 이벤트를 생성하고, 가용성을 확인하고, 예약을 관리합니다. 모든 것이 자연어를 통해 이루어집니다.",
      s030: '"이번 달 내 Google Calendar 동기화"',
      s031: '"다음 주 화요일 팀 회의를 위해 30분 시간을 찾아보세요."',
      s032: '"매주 평일 오전 9시에 반복되는 스탠드업 만들기"',
      s033: '"다음 주에 시간이 있는지 보여 줘"',
      s034: "비교 방법",
      s035: "캘린더 UI",
      s036: "완전하고 단단함",
      s037: "최소",
      s038: "완전하고 완벽하게 사용자 정의 가능",
      s039: "AI 일정 잡기",
      s040: "자연어, 모든 제어",
      s041: "예약 페이지",
      s042: "약속 시간대",
      s043: "예, 제한된 브랜딩",
      s044: "완전히 맞춤설정 가능한 자체 도메인",
      s045: "맞춤화",
      s046: "설정만",
      s047: "브랜딩 전용",
      s048: "전체 소스 코드",
      s049: "가격",
      s050: "무료 / 작업 공간",
      s051: "사용자당 월 $10+",
      s052: "무료 및 오픈 소스",
      s053: "몇 분 안에 시작하세요",
      s054: "템플릿에서 시작하고 Google Calendar을 연결하고 AI으로 예약을 시작합니다.",
      s055: "문서 읽기",
      s056: "모든 템플릿 보기",
      s057: "호스팅 데모 참고",
      s058: "양방향 동기화",
      faq: {
        question1: "Agent-Native Calendar란 무엇인가요?",
        answer1:
          "Agent-Native Calendar 템플릿은 무료 오픈 소스입니다. Google Calendar와 연결되는 AI 일정 관리 도구입니다. AI 에이전트로 일정을 관리하고 미팅 시간을 찾거나, 예약 링크를 공유해 다른 사람이 나와 일정을 잡게 할 수 있습니다.",
        question2: "어떤 캘린더를 연결할 수 있나요?",
        answer2:
          "여러 Google 계정을 연결해 일정을 함께 볼 수 있습니다. 새로 만들거나 수정한 일정은 선택한 계정의 기본 캘린더에 기록됩니다. 읽기 전용 ICS나 webcal 피드도 표시할 수 있지만, 이는 Outlook이나 Apple 캘린더와의 양방향 연동이 아닙니다. 공유된 Google 캘린더는 보기 전용입니다.",
        question3: "AI 에이전트가 내 캘린더로 무엇을 할 수 있나요?",
        answer3:
          "AI 에이전트는 일정을 확인하고, 가능한 미팅 시간을 찾고, 일정을 만들거나 변경할 수 있습니다. 시간을 찾아 달라고 요청하면 가용성 규칙과 기존 일정을 확인하고, 접근 가능한 경우 지정한 참석자의 여유/바쁨 정보도 함께 확인합니다. 미팅이 예약되기 전에 제안된 시간을 직접 선택합니다.",
        question4: "나와 미팅을 예약하려면 계정이 필요한가요?",
        answer4:
          "아니요. 공개 예약 링크가 있으면 누구나 로그인 없이 가능한 시간을 선택하고 예약 질문에 답할 수 있습니다. 예약 후에는 미팅을 변경하거나 취소할 수 있는 개인 링크를 받습니다.",
        question5: "예약 링크로 여러 호스트의 가용성을 확인할 수 있나요?",
        answer5:
          "네. 필수 공동 호스트를 추가하면 Calendar가 시간을 제안하기 전에 공동 호스트의 여유/바쁨 정보를 확인합니다. 각 공동 호스트가 설정한 근무 시간까지 반영하려면, 서로의 캘린더를 오버레이로 추가해야 합니다. 이러한 상호 공유가 없으면 Calendar는 여유/바쁨 정보만 확인합니다.",
      },
    },
    assets: {
      faq: {
        question1: "Agent-Native Assets는 무엇인가요?",
        answer1:
          "Agent-Native Assets는 AI 이미지·동영상 생성 기능을 갖춘 무료 오픈소스 브랜드 자산 라이브러리입니다. 기존 미디어를 정리하고 브랜드 레퍼런스를 제공한 뒤, AI 에이전트와 함께 여러 프로젝트에서 자산을 생성, 편집, 재사용할 수 있습니다.",
        question2: "Assets는 브랜드 가이드라인을 어떻게 활용하나요?",
        answer2:
          "로고, 참고 이미지, 색상, 스타일 노트를 브랜드 키트에 추가하세요. 재사용 가능한 템플릿은 특정 콘텐츠 유형에 대한 지침을 제공합니다. AI 에이전트는 이 맥락을 활용해 생성을 이끌며, 저장하기 전에 결과를 검토하고 다듬을 수 있습니다.",
        question3: "기존 이미지와 동영상을 업로드하고 정리할 수 있나요?",
        answer3:
          "네. 기존 미디어를 업로드하거나 URL에서 자산을 가져온 뒤, 생성된 작업과 함께 라이브러리와 폴더로 정리하세요. 라이브러리를 둘러보고 검색하거나, 자산을 레퍼런스로 재사용하거나, 다른 프로젝트용으로 내보낼 수 있습니다.",
        question4: "제 AI 에이전트가 다른 앱에서 Assets를 사용할 수 있나요?",
        answer4:
          "네. 지원되는 에이전트를 Assets의 MCP 통합을 통해 연결하면 채팅에서 미디어를 검색, 생성, 선택할 수 있습니다. Agent-Native 앱도 자산을 요청하거나 선택기를 삽입할 수 있습니다. 실제로 제공되는 경험은 호스트 앱과 Assets의 연결 방식에 따라 달라집니다.",
        question5: "Assets가 생성된 이미지에 실제 로고를 사용할 수 있나요?",
        answer5:
          "네. 브랜드 키트에 기준 로고를 설정하고 생성 시 로고 합성을 활성화하세요. Assets는 생성 후 원본 로고를 이미지에 배치하므로 이미지 모델이 로고를 다시 그리지 않습니다. 사용하기 전에 배치 상태와 주변 이미지를 확인하세요.",
      },
      s001: "Assets 앱 스크린샷",
      imageCredits: "이미지 크레딧",
      heroEyebrow: "Assets",
      heroTitle: "대화에서 브랜드 이미지 생성",
      heroDescription:
        "필요한 것이 무엇인지 설명하고, 에이전트에게 브랜드 키트나 참조 자료를 제공하고, 대화 중에 생성된 변형을 바로 비교해 보세요.",
      heroCta: "이미지 생성하기",
      useCasesHeading: "Assets로 무엇을 할 수 있나요?",
      useCasesBody:
        "캠페인 이미지를 만들거나, 기존 비주얼을 새 프로젝트에 맞게 조정하거나, 팀과 AI 에이전트가 함께 쓰는 브랜드 라이브러리를 마련해 보세요.",
      useCase1Title: "캠페인 비주얼 만들기",
      useCase1Body:
        "브랜드 레퍼런스를 활용해 블로그 이미지, 소셜 그래픽, 출시 비주얼을 AI 에이전트에게 요청하세요. 여러 옵션을 비교하고 선택한 것을 다듬으세요.",
      useCase2Title: "이미지를 새 프로젝트에 맞게 조정하기",
      useCase2Body:
        "기존 이미지를 AI 에이전트에게 전달하고, 배경을 바꾸거나 제목을 넣을 공간을 만드는 등 필요한 변경 사항을 설명하세요.",
      useCase3Title: "업무 전반에서 브랜드 자산 공유하기",
      useCase3Body:
        "로고, 제품 이미지, 브랜드 레퍼런스를 한곳에 모아두면 팀원과 연결된 AI 에이전트가 프레젠테이션, 웹사이트, 다른 프로젝트에 쓸 미디어를 찾을 수 있습니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "생성하고, 다듬고, 재사용하는 데 필요한 모든 것",
      feature1Title: "브랜드 자산 라이브러리",
      feature1Body:
        "업로드하거나 생성한 미디어를 라이브러리와 폴더로 정리하세요. AI 에이전트가 사용할 로고, 참고 이미지, 스타일 노트를 추가할 수 있습니다.",
      feature2Title: "AI 이미지·동영상 생성",
      feature2Body:
        "필요한 미디어를 설명하고 브랜드 레퍼런스를 선택하세요. 이미지 옵션이나 짧은 동영상을 생성한 뒤, 저장하기 전에 결과를 검토하세요.",
      feature3Title: "이미지 편집",
      feature3Body:
        "AI 에이전트에게 이미지 편집이나 스타일 변경을 요청하세요. 기존 자산을 참고로 활용하고, 피드백을 통해 다듬어 나가세요.",
      feature4Title: "재사용 가능한 템플릿",
      feature4Body:
        "블로그 커버 이미지나 소셜 그래픽처럼 반복되는 작업을 위한 생성 지침을 저장하세요. 템플릿을 브랜드 키트와 연결하면 그 레퍼런스를 재사용할 수 있습니다.",
      feature5Title: "원본 로고 배치",
      feature5Body:
        "브랜드 키트의 로고를 설정하고 생성된 이미지에 추가하세요. 로고 합성은 새로 생성하는 대신 원본 파일을 그대로 배치합니다.",
      feature6Title: "에이전트 액세스",
      feature6Body:
        "AI 에이전트를 연결해 라이브러리를 검색하고, 미디어를 생성하고, 채팅에서 자산을 선택하세요. 지원되는 앱은 자산 선택기를 삽입할 수도 있습니다.",
      finalCtaHeading: "다음 브랜드 자산을 만들어 보세요",
      finalCtaBody:
        "레퍼런스를 선택하고 필요한 것을 AI 에이전트에게 알려주세요.",
      finalCtaButton: "이미지 생성하기",
    },
    clips: {
      s001: "Clips 템플릿 스크린샷",
      heroEyebrow: "Clips",
      heroTitle: "AI 에이전트가 보고 들을 수 있는 화면 녹화",
      heroDescription:
        "Clips는 버그, 피드백, 사용법을 AI 에이전트와 공유할 수 있는 무료 오픈소스 화면 녹화 도구입니다.",
      heroCta: "클립 녹화하기",
      useCasesHeading: "Clips로 무엇을 할 수 있나요?",
      useCasesBody:
        "직접 녹화한 클립이나 다른 사람이 공유해 준 클립으로 시작해 보세요. AI 에이전트에게 맥락을 전달하고 필요한 것을 말해 주세요.",
      useCase1Title: "녹화된 피드백에 따라 작업하기",
      useCase1Body:
        "녹화된 피드백을 AI 에이전트에게 전달해 계획으로 정리하거나 요청된 변경 사항을 구현하도록 도와달라고 하세요.",
      useCase2Title: "보고된 버그 조사하기",
      useCase2Body:
        "버그 녹화 영상을 AI 에이전트와 공유해 무엇이 잘못되었는지 조사하고 다음 단계를 정리하도록 하세요.",
      useCase3Title: "녹화된 작업 지시로 결과물 만들기",
      useCase3Body:
        "녹화된 작업 지시를 활용해 AI 에이전트가 발표 자료, 디자인, 콘텐츠, 앱 변경 사항을 만들도록 안내하세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "녹화, 전사, 공유에 필요한 모든 것",
      feature1Title: "에이전트가 읽을 수 있는 녹화",
      feature1Body:
        "하나의 에이전트가 읽을 수 있는 링크를 통해 클립의 전사와 타임스탬프가 찍힌 이미지를 AI 에이전트와 공유하세요.",
      feature2Title: "자동 전사",
      feature2Body:
        "녹화, 회의, 구술 내용의 전사를 받아보세요. 전사의 어느 줄이든 클릭하면 해당 시점으로 이동해 재생됩니다.",
      feature3Title: "브라우저 디버그 로그",
      feature3Body:
        "Clips Chrome 확장 프로그램으로 녹화와 함께 콘솔 오류와 실패한 요청을 캡처하세요.",
      feature4Title: "내장 AI 에이전트",
      feature4Body:
        "내장 AI 에이전트에게 클립 하나 또는 전체 라이브러리에 대해 질문하고, 채팅에서 전사를 편집하게 하세요.",
      feature5Title: "검색 가능한 녹화 라이브러리",
      feature5Body:
        "전사 내용을 검색해 클립을 찾아보세요. 폴더, 태그, 팀 스페이스로 녹화를 정리할 수 있습니다.",
      feature6Title: "누르고 말하는 구술 입력",
      feature6Body:
        "데스크톱 앱에서 Fn 키를 눌러 다른 앱에 구술 입력을 하세요. 전사 내용과 정리된 텍스트는 기록에서 다시 확인할 수 있습니다.",
      teammatesLine: "팀원들도 플레이어에서 같은 녹화 영상을 볼 수 있습니다.",
      teammatesLinkLabel: "에이전트 공유 가이드 읽기",
      finalCtaHeading: "다음 클립을 업무에 활용해 보세요",
      finalCtaBody:
        "설명을 녹화하거나 공유된 클립을 AI 에이전트에게 전달해 보세요.",
      finalCtaButton: "클립 녹화하기",
      s002: "화면 녹화",
      s003: "브라우저 디버그 로그",
      s004: "받아쓰기",
      s005: "볼 수 있고 들을 수 있음",
      s006: "모든 템플릿",
      s007Primary: "AI가 보고 들을 수 있는",
      s007Secondary: "화면 녹화.",
      s008: "브라우저 디버그 로그를 캡처하고 스크립트를 생성하며 내장 받아쓰기를 사용하세요. 100% 무료, 오픈 소스, 사용자 지정 가능.",
      s063: "맞춤형 추천 받기",
      s064: "이 프롬프트를 Claude, ChatGPT 또는 Cursor에 붙여 넣어 Clips가 워크플로에 어떤 영향을 줄 수 있는지 확인하세요.",
      s009: "사용해 보기",
      s010: "당신이 할 수 있는 일",
      s011: "구독 스택 없이 하나의 앱, 하나의 라이브러리로 기록하고, 복사하고, 디버깅할 수 있습니다.",
      s012: "원클릭 화면 녹화",
      s013: "자동 성적 증명서",
      s014: "모든 화면 녹화, 회의, 받아쓰기는 전체 내용을 받아볼 수 있습니다. 상담원은 이를 오디오 레이어로 사용할 수 있으며 시청자는 라인을 클릭하여 해당 순간으로 이동할 수 있습니다.",
      s015: "푸쉬투톡 받아쓰기",
      s016: "검색 가능한 Video 라이브러리",
      s017: "화면 녹화, 회의 기록, 받아쓰기가 모두 함께 색인화됩니다. 제목뿐만 아니라 말한 내용을 기준으로 라이브러리 전체를 검색하세요.",
      s018: "모든 성적표에서 전체 텍스트 검색",
      s019: "폴더, 태그 및 팀 작업 공간",
      s020: "타임스탬프가 표시된 댓글 및 반응",
      s021: "브랜드 플레이어 페이지",
      s022: "플레이어를 자체 호스팅합니다. 브랜드, 클릭 유도 문구, 분석을 맞춤화하세요. 이것이 바로 귀하의 코드입니다.",
      s023: "사용자 정의 도메인 및 테마",
      s024: "조회수, 시청률, 이탈률",
      s025: "모든 사이트에 삽입 가능",
      s026: "에이전트 기반 비디오 워크플로",
      s027: "에이전트에게 라이브러리에 관해 무엇이든 물어보거나 공유된 Clips 링크를 다른 에이전트에 붙여넣으세요. 에이전트는 기록을 읽고, 타임스탬프가 표시된 프레임을 검사하고, 캡처된 콘솔 오류와 버그 뒤에 실패한 요청을 읽고, 녹음에서 작성된 후속 조치 초안을 작성할 수 있습니다.",
      s028: '"오늘의 스탠드업에서 작업 항목 가져오기"',
      s029: '"내가 출시 계획을 설명한 받아쓰기를 찾아보세요"',
      s030: '"이 회의에서 후속 이메일 초안을 작성하세요."',
      s031: '"이 버그 클립의 콘솔 오류를 읽고 수정 사항을 제안하세요."',
      s032: "비교 방법",
      s033: "화면 녹화",
      s034: "예",
      s035: "No",
      s036: "브라우저 디버그 캡처(콘솔 + 네트워크)",
      s037: "Calendar-동기화된 회의록",
      s038: "푸쉬투톡 받아쓰기",
      s039: "AI 요약 및 작업 항목",
      s040: "제한적",
      s041: "전체 상담사: 장, 작업, Q&A",
      s042: "상담원이 스크립트 및 코드를 편집합니다.",
      s043: "붙여넣을 수 있는 에이전트 미디어 링크",
      s044: "성적 증명서만",
      s045: "로그 + 스크린샷 번들",
      s046: "메모만",
      s047: "텍스트만",
      s048: "스크립트 + 타임스탬프가 지정된 프레임",
      s049: "데이터 소유권",
      s050: "공급업체의 스토리지",
      s051: "공급업체의 클라우드",
      s052: "데이터뿐만 아니라 앱 코드 자체도 직접 소유합니다.",
      s053: "가격",
      s054: "사용자당 월 $15-30",
      s055: "무료 + 유료 등급",
      s056: "사용자당 월 $18-25",
      s057: "사용자당 월 $12-15",
      s058: "무료 및 오픈 소스",
      s059: "지금 시작하기",
      s060: "캡처할 항목을 선택한 다음 Clips에서 녹화를 시작하세요.",
      s062: "모든 템플릿 보기",
      faq: {
        question1: "Agent-Native Clips란 무엇인가요?",
        answer1:
          "Agent-Native Clips는 버그, 피드백, 사용법을 AI 에이전트와 공유할 수 있는 무료 오픈소스 화면 녹화 도구입니다. AI 에이전트에게 녹화의 전사와 타임스탬프가 찍힌 이미지를 제공하며, 사람들도 같은 클립을 시청할 수 있습니다.",
        question2: "Claude, ChatGPT, Cursor와 녹화 내용을 공유할 수 있나요?",
        answer2:
          "Clips는 전사 내용과 타임스탬프가 찍힌 이미지를 담은, 에이전트가 읽을 수 있는 링크를 제공합니다. 두 가지를 모두 활용하려면 에이전트가 링크된 콘텐츠를 열고 이미지를 읽을 수 있어야 합니다. 일부 채팅 모드는 전사 내용은 읽을 수 있지만 이미지는 별도로 업로드해야 합니다.",
        question3: "화면을 녹화하려면 Chrome 확장 프로그램이 필요한가요?",
        answer3:
          "아니요. Clips 웹 앱에서 바로 녹화할 수 있습니다. 시연 중인 탭의 콘솔 메시지와 네트워크 진단 정보도 함께 얻고 싶을 때는 Chrome 확장 프로그램을 사용하세요.",
        question4: "AI 에이전트가 제 화면 녹화 영상을 볼 수 있나요?",
        answer4:
          "Clips에서는 호환되는 AI 에이전트가 전사 내용과 타임스탬프가 찍힌 이미지를 통해 녹화 내용을 이해할 수 있습니다. 영상을 재생하는 대신 텍스트와 이미지를 활용하므로, 어떤 일이 있었는지 질문하거나 녹화 내용을 바탕으로 AI 에이전트에게 작업을 맡길 수 있습니다.",
        question5: "공유된 녹화 영상은 누가 볼 수 있나요?",
        answer5:
          "조직에서 설정을 변경하지 않는 한 녹화 영상은 기본적으로 공개 링크를 사용하며, 링크를 가진 사람은 누구나 접근할 수 있습니다. 비공개 및 조직 내 접근 옵션도 제공되며, 비공개 클립은 녹화 내용을 공개하지 않고도 임시 링크를 통해 에이전트와 공유할 수 있습니다.",
      },
      quickStart: {
        recordingMode: "녹화 모드",
        modeScreenCamera: "화면 + 카메라",
        modeScreenOnly: "화면만",
        modeCameraOnly: "카메라만",
        captureSource: "캡처 소스",
        surfaceWindow: "창",
        surfaceBrowser: "브라우저 탭",
        surfaceScreen: "화면",
        audioSource: "오디오 소스",
        defaultMicrophone: "기본 마이크",
        startRecording: "녹화 시작",
        uploadVideo: "동영상 업로드",
        importLoom: "Loom에서 가져오기",
      },
    },
    content: {
      s001: "Content 템플릿 스크린샷",
      heroEyebrow: "Content",
      heroTitle: "AI 에이전트와 함께 작업을 만들고 정리하세요",
      heroDescription:
        "Content는 문서, 작업 목록, 데이터베이스를 위한 무료 오픈소스 워크스페이스로, 사용자와 AI 에이전트가 함께 읽고 업데이트할 수 있습니다.",
      heroCta: "작업 정리하기",
      useCasesHeading: "Content로 무엇을 할 수 있나요?",
      useCasesBody:
        "초안 작업을 하거나, 해야 할 일을 추적하거나, 새 요청에 필요한 세부 정보를 모아 보세요.",
      useCase1Title: "콘텐츠 작성 및 검토하기",
      useCase1Body:
        "AI 에이전트에게 페이지 초안 작성, 구절 수정, 글에 대한 댓글 남기기를 요청해 보세요. 어떤 도움을 받을지는 직접 선택할 수 있습니다.",
      useCase2Title: "에이전트와 함께 작업 추적하기",
      useCase2Body:
        "작업, 상태, 다음 단계를 공유 테이블에 정리해 보세요. 프로젝트를 진행하는 동안 연결된 AI 에이전트에게 업데이트를 요청할 수 있습니다.",
      useCase3Title: "프로젝트 요청 수집하기",
      useCase3Body:
        "디자인 요청이나 다른 팀 업무를 위한 테이블을 만들어 보세요. 각 필드에 지침을 추가하면 AI 에이전트가 누락된 세부 정보를 물어볼 수 있습니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "작성하고, 정리하고, 협업하는 데 필요한 모든 것",
      feature1Title: "AI 작성 및 검토",
      feature1Body:
        "초안을 받고, 선택한 텍스트에 대한 수정을 요청하거나, 댓글을 요청해 보세요. AI 에이전트가 문서에서 직접 작업합니다.",
      feature2Title: "문서와 중첩된 페이지",
      feature2Body:
        "제목, 표, 이미지, 코드 블록으로 페이지를 작성하세요. 관련 문서를 프로젝트 아래로 그룹화하고, 제목과 내용으로 검색해 찾을 수 있습니다.",
      feature3Title: "데이터베이스와 뷰",
      feature3Body:
        "작업을 테이블, 보드, 캘린더로 정리하세요. 담당자, 날짜, 상태를 위한 필드를 추가할 수 있으며, 각 행 뒤에는 전체 문서가 있습니다.",
      feature4Title: "페이지 및 필드 지침",
      feature4Body:
        "페이지나 데이터베이스 필드에 무엇이 들어가야 하는지 설명하세요. 원하는 정보와 형식에 대한 안내를 AI 에이전트에게 제공할 수 있습니다.",
      feature5Title: "연결된 AI 에이전트",
      feature5Body:
        "Claude Code, Codex, Cursor 같은 도구의 에이전트를 연결해, 내장된 에이전트와 함께 문서와 데이터베이스를 읽고 업데이트하게 하세요.",
      feature6Title: "팀 협업",
      feature6Body:
        "페이지를 함께 편집하고, 구절에 댓글을 달고, 스레드에서 답장하세요. 특정 사람이나 조직과 공유하고 접근 권한 수준을 선택할 수 있습니다.",
      finalCtaHeading: "다음 프로젝트를 Content로 가져오세요",
      finalCtaBody:
        "이미 팀에서 사용 중인 문서, 작업 목록, 테이블로 시작해 보세요.",
      finalCtaButton: "작업 정리하기",
      s002: "모든 템플릿",
      s003: "MDX을 위한 오픈 소스 Obsidian",
      s004: "Obsidian와 같은 로컬 Markdown/MDX 파일을 편집하고, 풍부한 대화형 사용자 정의 블록을 생성하고, 문서를 아는 AI 에이전트로 작성하세요.",
      s005: "사용해 보기",
      s006: "쓰기",
      s007: "서식, 제목, 코드 블록 및 미디어가 포함된 로컬 Markdown/MDX용 리치 편집기입니다.",
      s008: "AI로 개선",
      s009: "선택한 항목의 어조를 다시 작성, 확장, 요약 또는 변경합니다.",
      s010: "MDX 블록을 구축하세요",
      s011: "대화형 구성 요소를 생성하고 문서에서 편집 가능한 상태로 유지하세요.",
      s012: "필요한 모든 것",
      s013: "MDX을 위한 Obsidian과 같은 완전한 콘텐츠 작업 공간으로 필요할 때 Notion 스타일의 협업이 가능합니다.",
      s014: "프로젝트 및 문서",
      s015: "중첩된 문서를 사용하여 프로젝트로 구성합니다. 사이드바 트리 탐색 및 검색.",
      s016: "브랜드 인지도 AI",
      s017: "상담원은 귀하의 음성, 스타일 가이드 및 어조를 학습합니다. Every draft sounds like you.",
      s018: "Two-way Notion sync. Notion에서 페이지를 가져오고, 로컬로 편집하고, 변경 사항을 다시 푸시하세요.",
      s019: "로컬 Markdown/MDX 파일",
      s020: "Obsidian과 같이 저장소 문서를 직접 편집하고, 변경 사항을 미리 보고, 호스팅 모드를 사용할 때 다시 동기화하세요.",
      s021: "사용자 정의 MDX 블록",
      s022: "대화형 로컬 구성 요소를 생성하여 MDX에 삽입하고 UI 문서에서 소품을 편집합니다.",
      s023: "스크립트 자동화",
      s024: "일괄 콘텐츠 생성, 상호 참조 및 게시 파이프라인.",
      s025: "자기 개선",
      s026: "The agent modifies the app itself. Need a new workflow? 그냥 물어보세요.",
      s027: "여기에 쓰고, 어디에나 게시하세요",
      s028: "스크립트를 통해 헤드리스 CMS에 연결하세요. 에이전트는 전체 워크플로를 처리합니다.",
      s029: "에이전트가 게시 스크립트를 자율적으로 실행합니다.",
      s030: "Markdown, HTML 또는 원하는 형식",
      s031: "파일 우선 워크플로를 위한 선택적 로컬 Markdown/MDX 동기화",
      s032: "편집기의 초안 콘텐츠",
      s033: '"이것을 WordPress에 게시하세요."',
      s034: "에이전트가 게시 스크립트를 실행합니다.",
      s035: "Content 귀하의 사이트에 라이브",
      s036: "비교 방법",
      s037: "편집자 UI",
      s038: "완전하고 단단함",
      s039: "Chat만",
      s040: "전체, 사용자 정의 가능",
      s041: "브랜드 인지도",
      s042: "대화별",
      s043: "지속성, 훈련됨",
      s044: "로컬 MDX 파일",
      s045: "Markdown 일부 도구에서는",
      s046: "수동 복사-붙여넣기",
      s047: "사용자 정의 블록을 사용한 직접 파일 편집",
      s048: "CMS 퍼블리싱",
      s049: "별도의 단계",
      s050: "통합 워크플로",
      s051: "맞춤화",
      s052: "플러그인만",
      s053: "프롬프트만",
      s054: "전체 소스 코드",
      s055: "가격",
      s056: "좌석당",
      s057: "구독",
      s058: "무료 및 오픈 소스",
      s059: "몇 분 안에 시작하세요",
      s060: "MDX 문서를 가져와 대화형 블록을 생성하고 AI로 글쓰기를 시작하세요.",
      s061: "문서 읽기",
      s062: "모든 템플릿 보기",
      faq: {
        question1: "Agent-Native Content란 무엇인가요?",
        answer1:
          "Agent-Native Content는 문서, 작업, 데이터베이스를 위한 무료 오픈소스 워크스페이스입니다. AI 문서 편집기와 구조화된 테이블, 공유 페이지를 결합해 사람과 연결된 AI 에이전트가 함께 읽고 업데이트할 수 있게 해줍니다.",
        question2: "Content에서 제 AI 에이전트를 사용할 수 있나요?",
        answer2:
          "네. Content는 Claude Code, Codex, Cursor 같은 지원 도구를 위한 MCP 연결을 제공합니다. 연결하고 접근 권한을 승인하면, 에이전트가 사용 가능한 문서와 데이터베이스로 작업할 수 있습니다. Content에 내장된 에이전트도 사용할 수 있습니다.",
        question3: "다시 쓰지 않고 AI에게 제 글을 검토해 달라고 할 수 있나요?",
        answer3:
          "네. AI 에이전트에게 문서나 특정 구절에 댓글을 남겨 달라고 요청하세요. 피드백을 읽고 직접 수정하거나, 에이전트에게 텍스트 수정을 맡길 수도 있습니다. 댓글만 요청한다면 글쓰기를 넘길 필요가 없습니다.",
        question4: "Content로 작업을 추적하고 팀 요청을 수집할 수 있나요?",
        answer4:
          "네. 담당자, 상태, 완료일, 다음 단계 같은 필드로 데이터베이스를 만들어 보세요. 각 필드에 무엇을 입력해야 하는지 설명을 추가하면, 항목을 만들거나 업데이트할 때 AI 에이전트가 그 설명을 참고해 누락된 정보를 물어볼 수 있습니다.",
        question5:
          "누가 제 작업을 수정할 수 있는지 관리하고, 이전 버전으로 복원할 수 있나요?",
        answer5:
          "네. 새 문서는 기본적으로 비공개입니다. 뷰어, 편집자, 관리자 권한으로 공유하고, 페이지 버전 기록을 사용해 이전 스냅샷으로 복원할 수 있습니다. 스냅샷을 복원하면 페이지의 현재 콘텐츠가 대체됩니다.",
      },
    },
    design: {
      s001: "Design 템플릿 스크린샷",
      heroEyebrow: "Design",
      heroTitle: "AI 에이전트로 인터랙티브 프로토타입 디자인하기",
      heroDescription:
        "Design은 무료 오픈소스 AI 디자인 및 프로토타이핑 도구로, 브랜드에 맞는 페이지와 제품 인터페이스를 만들고 디자인은 직접 편집할 수 있습니다.",
      heroCta: "무료로 디자인하기",
      useCasesHeading: "Design으로 무엇을 할 수 있나요?",
      useCasesBody:
        "만들기 전에 새로운 페이지, 제품 흐름, 인터페이스를 살펴보세요. 브리핑과 중요한 세부 사항을 AI 에이전트에게 전달하세요.",
      useCase1Title: "랜딩페이지 아이디어 살펴보기",
      useCase1Body:
        "캠페인이나 제품 브리핑을 랜딩페이지 프로토타입으로 바꿔 보세요. 메시지, 레이아웃, 행동 유도 문구를 팀과 함께 검토하세요.",
      useCase2Title: "제품 흐름 다듬기",
      useCase2Body:
        "온보딩, 가입, 결제 흐름의 프로토타입을 만드세요. 구현을 확정하기 전에 단계를 살펴보고 경험을 다듬으세요.",
      useCase3Title: "대시보드와 내부 도구 디자인하기",
      useCase3Body:
        "워크플로 요구 사항을 대시보드나 관리자 인터페이스로 바꿔 보세요. 사용자가 정보를 어떻게 찾고 일상 업무를 어떻게 완료할지 살펴보세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading:
        "디자인하고, 프로토타입을 만들고, 공유하는 데 필요한 모든 것",
      feature1Title: "인터랙티브 프로토타입",
      feature1Body:
        "필요한 페이지나 흐름을 설명하세요. AI 에이전트가 미리보기에서 바로 사용해 볼 수 있는 상호작용이 담긴 HTML 프로토타입을 만들어 줍니다.",
      feature2Title: "AI 및 비주얼 편집",
      feature2Body:
        "비주얼 컨트롤로 텍스트, 간격, 스타일을 조정하거나, AI 에이전트에게 레이아웃과 상호작용 변경을 요청하세요.",
      feature3Title: "나란히 비교하는 디자인 변형",
      feature3Body:
        "AI 에이전트에게 다양한 디자인 방향을 요청하세요. 캔버스에서 비교하고, 방향을 정한 뒤 계속 다듬어 가세요.",
      feature4Title: "재사용 가능한 브랜드 스타일",
      feature4Body:
        "색상, 타이포그래피, 스타일이 담긴 디자인 시스템을 연결하세요. 프로젝트 전반에서 새 디자인과 수정 작업을 이끄는 데 활용하세요.",
      feature5Title: "디자인 리뷰 코멘트",
      feature5Body:
        "특정 요소에 피드백을 고정해 맥락을 명확하게 유지하세요. AI 에이전트에게 코멘트를 보내 변경 사항을 함께 처리하세요.",
      feature6Title: "HTML 내보내기 및 코드 인계",
      feature6Body:
        "디자인 파일의 HTML이나 ZIP을 내보내세요. 개발자나 코딩 에이전트에게 프로토타입과 맥락을 전달해 구현을 이어가도록 하세요.",
      finalCtaHeading: "다음 디자인을 시작하세요",
      finalCtaBody:
        "브리핑을 가져오세요. 가능성을 살펴보세요. 세부 사항을 다듬으세요.",
      finalCtaButton: "무료로 디자인하기",
      s002: "설명하다",
      s003: "생성",
      s004: "구체화",
      s005: "모든 템플릿",
      s006: "오픈 소스 디자인 작업 공간",
      s007: "대화형 디자인과 프로토타입을 만드세요. 익숙한 도구로 다듬거나 대화형 편집으로 마무리하세요. 어디로든 내보낼 수 있습니다.",
      s008: "무언가 디자인하기",
      s009: "작동 원리",
      s010: "필요한 모든 것",
      s011: "소스를 작성하고 다듬는 에이전트가 있는 프로토타입 스튜디오입니다.",
      s012: "HTML 프로토타입 완성",
      s013: "미리보기 iframe에서 렌더링되고 직접 내보낼 수 있는 독립형 Alpine/Tailwind HTML을 생성합니다.",
      s014: "변형 생성",
      s015: "여러 방향에서 시작하여 앱에서 비교하고 가장 강력한 디자인을 계속 개선해 보세요.",
      s016: "컨트롤 조정",
      s017: "에이전트가 더 큰 구조 및 복사 변경 사항을 처리하는 동안 공통 설계 변수를 시각적으로 조정합니다.",
      s018: "대화형 편집",
      s019: '"제목을 더 굵게 만드세요", "더 따뜻한 색상을 사용해 보세요", "CTA 버튼을 추가하세요". 에이전트는 기본 HTML을 업데이트합니다.',
      s020: "Design 시스템",
      s021: "재사용 가능한 디자인 시스템 기본 설정을 저장하여 새로운 세대가 귀하의 제품 언어에 더 가까이 다가갈 수 있도록 하세요.",
      s022: "어디서나 내보내기",
      s023: "공유하거나 전달할 준비가 되면 생성된 프로토타입에서 HTML, ZIP 또는 PDF을 내보냅니다.",
      s024: "소스 우선 미리보기",
      s025: "미리보기는 상담원이 편집하고 내보내기에서 사용하는 것과 동일한 HTML에서 렌더링되므로 개념과 전달 사이의 변환이 적습니다.",
      s026: "생성된 프로토타입의 Iframe 미리보기",
      s027: "내보내기 가능한 HTML, ZIP 및 PDF 아티팩트",
      s028: "대화 개선",
      s029: "에이전트는 프로토타입 소스를 편집합니다. 일반 영어 지침은 복사, 레이아웃, 색상, 간격 및 상호 작용에 대한 변경 사항이 됩니다.",
      s030: '"더 고급스러워 보이도록 해주세요"',
      s031: '"더 어두운 색상 팔레트를 사용해 보세요"',
      s032: '"영웅 레이아웃을 더욱 사설적으로 만드세요"',
      s033: '"이것의 세 가지 변형을 생성하세요"',
      s034: "비교 방법",
      s035: "정적 모형 도구",
      s036: "원샷 발전기",
      s037: "비주얼 편집기",
      s038: "시각적 우선",
      s039: "프롬프트 우선",
      s040: "에이전트 + 미리보기 + 코드",
      s041: "AI세대",
      s042: "제한적 / 플러그인",
      s043: "원샷 프롬프트",
      s044: "반복적, 대화형",
      s045: "편집 가능한 출력",
      s046: "도구 기본 파일",
      s047: "종종 정적",
      s048: "HTML/CSS/JS를 완료하세요.",
      s049: "맞춤화",
      s050: "플러그인만",
      s051: "프롬프트만",
      s052: "전체 소스 코드",
      s053: "가격",
      s054: "사용자당 월 $15부터",
      s055: "이미지당 크레딧",
      s056: "무료 및 오픈 소스",
      s057: "몇 분 안에 시작하세요",
      s058: "템플릿에서 시작하고 소스를 편집하는 에이전트를 사용하여 대화형 프로토타입 생성을 시작합니다.",
      s059: "문서 읽기",
      s060: "모든 템플릿 보기",
      s061: "100% 무료, 오픈 소스, 사용자 지정 가능.",
      faq: {
        question1: "Agent-Native Design이란 무엇인가요?",
        answer1:
          "Agent-Native Design은 무료 오픈소스 AI 디자인 및 프로토타이핑 도구입니다. AI 에이전트로 인터랙티브 HTML 프로토타입을 만들고, 브랜드를 적용하고, 비주얼 컨트롤이나 채팅으로 디자인을 다듬으세요. 결과물을 공유해 피드백을 받거나 개발을 위해 내보낼 수 있습니다.",
        question2: "AI가 생성한 후에 디자인을 편집할 수 있나요?",
        answer2:
          "네. 비주얼 컨트롤로 텍스트, 간격, 스타일을 조정하거나, AI 에이전트에게 디자인 변경을 요청하세요. 여러 방향을 비교해 보고 선택한 방향을 계속 다듬어 갈 수 있습니다.",
        question3: "제 디자인 시스템을 사용할 수 있나요?",
        answer3:
          "네. 디자인 시스템을 연결해 색상, 타이포그래피, 스타일, 브랜드 지침을 안내할 수 있습니다. 여러 디자인에서 재사용하고, AI 에이전트가 수정할 때 참고할 컨텍스트로도 사용할 수 있습니다.",
        question4: "Figma의 디자인으로 작업할 수 있나요?",
        answer4:
          "네. Design은 Figma 가져오기 워크플로와 Figma 전용 SVG 내보내기를 지원합니다. 디자인을 옮긴 후에는 글꼴, 레이아웃, 편집 가능한 요소를 확인하세요. 호환성은 원본과 내보내기 형식에 따라 달라집니다.",
        question5: "무엇을 내보낼 수 있고, 완성된 앱인가요?",
        answer5:
          "디자인 파일의 HTML이나 ZIP을 내보내거나, 코딩 에이전트에게 인계할 준비를 하세요. 프로토타입은 개발의 출발점을 제공합니다. 애플리케이션 로직, 통합, 테스트, 배포는 여전히 구현과 검토가 필요합니다. HTML 내보내기는 외부 런타임 리소스를 사용할 수 있습니다.",
      },
    },
    dispatch: {
      s001: "Dispatch 템플릿 스크린샷",
      heroEyebrow: "Dispatch",
      heroTitle: "AI 에이전트를 한곳에서 조율하세요",
      heroDescription:
        "Dispatch는 연결된 Agent-Native 앱에 작업을 위임하고, 반복 작업을 예약하고, 공유 연결을 관리하는 무료 오픈소스 AI 에이전트 오케스트레이션 앱입니다.",
      heroCta: "작업 위임하기",
      useCasesHeading: "Dispatch로 무엇을 할 수 있나요?",
      useCasesBody:
        "연결된 앱에 도움을 요청하거나, 정기 업데이트를 설정하거나, 주의가 필요한 에이전트 실행을 조사하세요.",
      useCase1Title: "하나의 대화에서 작업 위임하기",
      useCase1Body:
        "지표 요약이나 답장 초안을 요청하세요. Dispatch가 연결된 Analytics 또는 Mail 에이전트에 요청을 전달하고 결과를 반환합니다.",
      useCase2Title: "반복되는 팀 업데이트 설정하기",
      useCase2Body:
        "연결된 앱에서 일일 지표 요약이나 주간 다이제스트를 예약하세요. 결과가 도착할 구성된 채널이나 받은편지함을 선택하세요.",
      useCase3Title: "에이전트 활동 조사하기",
      useCase3Body:
        "작업의 마지막 실행 결과와 오류를 확인하세요. 워크플로에 주의가 필요할 때 무슨 일이 있었는지 조사하기 위해 사용 가능한 스레드 및 모니터링 정보를 활용하세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "위임, 예약, 모니터링에 필요한 모든 것",
      feature1Title: "앱 간 위임",
      feature1Body:
        "작업을 처리할 연결된 앱으로 요청을 전송합니다. 각 앱은 자체 에이전트, 작업, 데이터를 사용하여 응답합니다.",
      feature2Title: "메시징 연결",
      feature2Body:
        "Slack이나 Telegram 같은 채널을 연결해 요청을 보내고 답장을 받으세요. ID를 연결하면 Dispatch가 어떤 워크스페이스 사용자가 요청하는지 알 수 있습니다.",
      feature3Title: "예약된 작업",
      feature3Body:
        "반복 작업에 일정을 지정하세요. 작업 활성화 여부, 마지막 실행 시각, 다음 실행 시각, 기록된 오류를 확인할 수 있습니다.",
      feature4Title: "저장된 전송 대상",
      feature4Body:
        "Slack 채널, Telegram 채팅 또는 이메일 주소를 전송 대상으로 저장하세요. 예약된 결과에 재사용하고 전송 상태를 확인할 수 있습니다.",
      feature5Title: "공유 통합",
      feature5Body:
        "제공업체 연결을 한 번 구성하고 이를 필요로 하는 앱에 접근 권한을 부여하세요. Dispatch에서 공유 연결과 앱 접근 권한을 관리하세요.",
      feature6Title: "워크스페이스 변경 승인",
      feature6Body:
        "다른 관리자가 Dispatch의 공유 리소스 및 설정 변경 사항을 검토하도록 요구하세요. 팀 워크스페이스에서 대기 중인 요청을 검토하고 승인하거나 거부하세요.",
      finalCtaHeading: "연결된 작업 하나로 시작하세요",
      finalCtaBody: "필요한 앱을 선택하고 Dispatch에 작업 조율을 요청하세요.",
      finalCtaButton: "작업 위임하기",
      s002: "+ Telegram 지원",
      s003: "에이전트 간",
      s004: "메모리",
      s005: "반복 작업",
      s006: "모든 템플릿",
      s007: "에이전트의 본거지",
      s008: "Slack, Telegram 또는 메신저를 통해 에이전트와 대화하면 다른 앱으로 라우팅됩니다. 작업, 메모리, 승인 및 A2A 위임이 모두 한곳에 있습니다.",
      s009: "사용해 보기",
      s010: "당신이 할 수 있는 일",
      s011: "Dispatch은 전체 에이전트 네이티브 스택에 대한 메신저 지향 전면 도어입니다.",
      s012: "스레드 컨텍스트, Block Kit 응답 및 인라인 승인을 통한 양방향 메시징. 어디에서나 이야기하세요.",
      s013: "Dispatch은 A2A 프로토콜을 통해 다른 에이전트 기반 앱으로 작업을 라우팅합니다. Mail, 슬라이드, 디자인 — 한 번의 채팅으로 모두 접근 가능합니다.",
      s014: "반복되는 작업",
      s015: "일일 대기, 주간 다이제스트, 시간별 확인 등 cron에서 실행되도록 에이전트를 예약합니다. 결과는 메신저로 전달됩니다.",
      s016: "승인",
      s017: "Slack에서 원탭 승인 뒤에 민감한 작업을 수행하세요. 작업별 구성: 이메일 보내기, 업데이트 게시, 자동화 실행.",
      s018: "영구 에이전트 메모리",
      s019: "Dispatch은 대화, 스레드 및 채널 전반의 컨텍스트를 기억합니다. 귀하의 선호 사항을 한 번만 알려주십시오. 그러면 해당 사항이 전달됩니다.",
      s020: "모든 대화에서 자동으로 캡처된 학습",
      s021: "사용자별, 조직별, 전역 메모리 범위",
      s022: "에이전트가 기억하는 내용을 검사하고 편집합니다.",
      s023: "앱 간 라우팅",
      s024: "Dispatch is the hub. 다른 에이전트 기반 앱을 연결하면 모든 요청이 해당 작업을 수행할 수 있는 에이전트로 라우팅됩니다.",
      s025: '"디자인팀에 덱 보내기" → Slides 에이전트',
      s026: '"최근 판매 이메일에 회신" → Mail 상담원',
      s027: '"이번 분기 이벤트 요약" → Analytics 에이전트',
      s028: "어디서나 상담원과 대화하세요",
      s029: "7 AM에 Slack로 상담원에게 DM을 보내고 기차에서 Telegram의 후속 조치를 취하고 전체 대화에 참여하려면 '스레드 열기' 버튼이 포함된 Block Kit 답장을 받으세요.",
      s030: '"내일 달력에 무슨 일 있어?"',
      s031: '"Monday 모두를 위한 덱을 만들어 보세요"',
      s032: '"매주 평일 9시 AM에 아침 스탠드업을 실행해 보세요."',
      s033: '"배포가 완료되면 알려주세요."',
      s034: "비교 방법",
      s035: "폐쇄된 AI 보조원",
      s036: "앱 간 라우팅",
      s037: "봇별",
      s038: "단일 제품",
      s039: "공급업체 정의",
      s040: "지속성, 범위 지정, 검사 가능",
      s041: "맞춤 코드",
      s042: "제한적",
      s043: "맞춤화",
      s044: "SDK 배관",
      s045: "휴무",
      s046: "전체 소스 코드",
      s047: "가격",
      s048: "앱별 수수료",
      s049: "사용자당 월 $20부터",
      s050: "무료 및 오픈 소스",
      s051: "몇 분 안에 시작하세요",
      s052: "템플릿에서 시작하고 Slack 또는 Telegram을 연결하고 에이전트를 모든 대화에 참여시키세요.",
      s053: "문서 읽기",
      s054: "모든 템플릿 보기",
      faq: {
        question1: "Agent-Native Dispatch란 무엇인가요?",
        answer1:
          "Agent-Native Dispatch는 Agent-Native 워크스페이스를 위한 무료 오픈소스 AI 에이전트 오케스트레이션 앱입니다. 연결된 앱 전반의 요청을 조율하고, 지원되는 채널에서 메시지를 수신하며, 반복 작업을 예약하고, 공유 통합을 관리합니다.",
        question2: "Dispatch는 어떤 앱과 함께 작동할 수 있나요?",
        answer2:
          "Dispatch는 워크스페이스에 연결되어 사용 가능한 앱(예: Analytics 또는 Mail)에 작업을 위임합니다. 각 앱은 자체 작업과 데이터를 처리합니다. Dispatch에 사용을 요청하기 전에 관련 연결과 권한을 구성하세요.",
        question3: "Slack이나 Telegram에서 Dispatch를 사용할 수 있나요?",
        answer3:
          "네. 필요에 따라 메시징 채널을 구성하고 ID를 워크스페이스 계정에 연결하세요. Dispatch는 해당 채널을 통해 요청을 받고 결과를 반환할 수 있습니다. 채널을 연결한다고 해서 모든 발신자에게 모든 앱에 대한 접근 권한이 자동으로 부여되는 것은 아닙니다.",
        question4: "에이전트가 일정에 따라 작업을 실행할 수 있나요?",
        answer4:
          "네. 반복 작업을 설정하고 필요한 경우 결과를 위한 전송 대상을 설정하세요. Dispatch는 작업의 마지막 실행, 다음 실행, 오류 상태를 표시하여 작업이 성공적으로 실행되었는지 확인할 수 있게 해줍니다.",
        question5: "Dispatch의 승인이 에이전트가 하는 모든 작업을 포괄하나요?",
        answer5:
          "아니요. 팀 워크스페이스에서 Dispatch는 공유 리소스 및 설정에 대한 자체 변경 사항의 검토를 요구할 수 있습니다. 이메일 전송 같은 연결된 앱 내부의 작업은 해당 앱 자체의 제어를 따릅니다. Dispatch 승인 대기열은 모든 에이전트 작업에 대한 보편적인 관문이 아닙니다.",
      },
    },
    forms: {
      s001: "Forms 템플릿 스크린샷",
      heroEyebrow: "Forms",
      heroTitle: "AI 에이전트로 양식 만들기",
      heroDescription:
        "Forms는 설문, 신청 양식, 요청 양식을 만들 수 있는 무료 오픈 소스 AI 양식 빌더입니다. 질문은 직접 편집할 수 있고, 응답 분석은 AI 에이전트가 도와줍니다.",
      heroCta: "양식 만들기",
      useCasesHeading: "Forms로 무엇을 할 수 있나요?",
      useCasesBody:
        "고객 피드백을 수집하거나, 이벤트에 참가자를 등록하거나, 팀이 요청을 처리하는 데 필요한 세부 정보를 모을 수 있습니다.",
      useCase1Title: "고객 피드백 수집",
      useCase1Body:
        "평점, 객관식 질문, 서술형 답변으로 고객 경험을 물어보세요. 받은 피드백은 AI 에이전트가 요약해 줄 수 있습니다.",
      useCase2Title: "신청 및 등록 수집",
      useCase2Body:
        "웨비나, 이벤트, 제품 대기 명단을 위한 양식을 만드세요. 연락처와 선호 사항을 수집한 뒤 제출 내용을 검토하거나 내보낼 수 있습니다.",
      useCase3Title: "프로젝트 요청 수집",
      useCase3Body:
        "디자인 요청, 프로젝트 개요, 내부 지원을 위한 양식을 제공하세요. 마감일, 요구 사항 등 팀에 필요한 세부 정보를 물어볼 수 있습니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "만들고, 공유하고, 검토하는 데 필요한 모든 것",
      feature1Title: "AI 양식 생성",
      feature1Body:
        "수집하고 싶은 내용을 설명하면 AI 에이전트가 양식을 만듭니다. 질문 추가나 기존 필드 수정도 요청할 수 있습니다.",
      feature2Title: "시각적 필드 편집",
      feature2Body:
        "라벨, 옵션, 필수 필드, 질문 순서를 직접 편집하세요. 텍스트, 이메일, 객관식, 날짜, 평점, 척도 등 필드 유형을 선택할 수 있습니다.",
      feature3Title: "조건부 질문",
      feature3Body:
        "이전 답변이 특정 조건과 일치할 때 후속 질문을 표시하세요. 예를 들어 누군가 '기타'를 선택하면 자세한 내용을 물어볼 수 있습니다.",
      feature4Title: "공개 양식 링크",
      feature4Body:
        "양식을 게시하고 링크를 공유하세요. 완료 메시지나 리디렉션을 설정하고, 응답 수집을 멈출 때 양식을 닫을 수 있습니다.",
      feature5Title: "응답 분석 및 내보내기",
      feature5Body:
        "표에서 제출 내용을 검토하거나 AI 에이전트에게 요약과 추세를 요청하세요. 응답 표는 CSV로 다운로드할 수 있습니다.",
      feature6Title: "제출 통합",
      feature6Body:
        "Slack, Discord, Google Sheets, 웹훅으로의 전달을 설정하세요. 새 응답은 해당 양식에 설정한 대상으로 전달됩니다.",
      finalCtaHeading: "다음 양식을 만들어보세요",
      finalCtaBody: "수집하고 싶은 내용을 AI 에이전트에게 알려주세요.",
      finalCtaButton: "양식 만들기",
      s002: "설명하다",
      s003: "생성",
      s004: "경로",
      s005: "모든 템플릿",
      s006Primary: "Typeform 및 Google Forms에 대한",
      s006Secondary: "오픈 소스 AI 대안",
      s007: "프롬프트에서 전체 양식을 생성하고, 필드를 대화식으로 구체화하고, 제출물을 Slack, Discord, Google Sheets 또는 웹훅으로 라우팅하세요. 데이터와 워크플로를 소유하세요. 응답당 비용이 없습니다.",
      s008: "사용해 보기",
      s009: "작동 원리",
      s010: "필요한 모든 것",
      s011: "AI이 내장된 전체 양식 작성기입니다.",
      s012: "모든 필드 유형",
      s013: "텍스트, 이메일, 숫자, 긴 텍스트, 선택, 다중 선택, 체크박스, 라디오, 날짜, 등급 및 척도.",
      s014: "시야 편집",
      s015: "편집기에서 또는 상담원에게 요청하여 라벨, 자리 표시자, 옵션, 필수 상태 및 필드 순서를 업데이트하세요.",
      s016: "맞춤형 스타일링",
      s017: '색상, 글꼴, 레이아웃 등 브랜드와 일치시키세요. 아니면 상담원에게 "우리 마케팅 사이트처럼 보이게 만들어주세요"라고 요청하세요.',
      s018: "제출 통합",
      s019: "각 응답이 도착하면 구조화된 제출을 Slack, Discord, Google Sheets 또는 웹훅으로 보냅니다.",
      s020: "공개 공유 페이지",
      s021: "각 양식에는 전체 SEO이 포함된 공개 URL이 있습니다. 모든 사이트에 삽입하거나 자신의 도메인에서 호스팅하세요.",
      s022: "제출 대시보드",
      s023: "정렬 가능한 테이블, 필터, CSV 내보내기 및 제출별 세부 정보 보기. 모든 데이터는 SQL 데이터베이스에 있습니다.",
      s024: "시각적 + 대화형 편집",
      s025: "Drag fields, edit labels, set validation. 또는 변경 사항을 설명하면 에이전트가 동일한 양식 스키마를 업데이트합니다.",
      s026: "끌어서 놓기 필드 재정렬",
      s027: "편집기와 함께 실시간 미리보기",
      s028: "전체 기록으로 실행 취소/다시 실행",
      s029: "대화형 양식 구축",
      s030: "필드별 갈기를 건너뛰세요. 양식을 한 번 설명하고 일반 언어로 구체화합니다.",
      s031: '"취업 지원서 작성"',
      s032: '"필요한 경험 수준 드롭다운을 추가하세요"',
      s033: '"이메일 필드를 필수로 입력하세요"',
      s034: '"각 제출물을 Slack에 게시하세요."',
      s035: "비교 방법",
      s036: "AI 양식 생성기",
      s037: "비주얼 편집기",
      s038: "예, 템플릿 바인딩",
      s039: "제한 / 없음",
      s040: "시각적 + 에이전트 + 코드",
      s041: "AI세대",
      s042: "없음 / 기본",
      s043: "원샷, 고정식",
      s044: "반복적, 대화형",
      s045: "제출 통합",
      s046: "매뉴얼",
      s047: "제한적",
      s048: "데이터 소유권",
      s049: "공급업체 서버",
      s050: "공급업체 호스팅",
      s051: "귀하의 SQL 데이터베이스",
      s052: "가격",
      s053: "응답당 수수료",
      s054: "구독",
      s055: "무료 및 오픈 소스",
      s056: "몇 분 안에 시작하세요",
      s057: "템플릿에서 시작하고 완전히 소유한 제출물 수집을 시작하세요.",
      s058: "문서 읽기",
      s059: "모든 템플릿 보기",
      faq: {
        question1: "Agent-Native Forms란 무엇인가요?",
        answer1:
          "Agent-Native Forms는 무료 오픈 소스 AI 양식 빌더입니다. AI 에이전트로 양식과 설문을 만들고, 필드를 시각적으로 편집하고, 공개 링크를 게시하고, 같은 앱에서 응답을 검토하거나 분석할 수 있습니다.",
        question2: "AI가 만든 양식을 나중에 편집할 수 있나요?",
        answer2:
          "네. 시각적 편집기에서 질문, 라벨, 옵션, 필수 필드, 필드 순서를 변경하거나 AI 에이전트에게 변경을 요청할 수 있습니다. 두 방식 모두 같은 양식을 업데이트합니다. 이전 응답을 기반으로 조건부 질문을 추가할 수도 있습니다.",
        question3: "제 양식에 응답하려면 계정이 필요한가요?",
        answer3:
          "아니요. 게시된 양식의 공개 링크가 있으면 누구나 계정 없이 응답을 제출할 수 있습니다. 초안 상태의 양식은 공개되지 않으며, 마감된 양식은 새 응답을 받지 않습니다.",
        question4: "익명으로 피드백을 수집할 수 있나요?",
        answer4:
          "네. 익명 모드를 사용하면 제출자 신원과 출처 메타데이터가 생략됩니다. 응답을 완전히 익명으로 유지하려면 이름, 이메일 주소 등 신원을 알 수 있는 정보를 묻는 질문도 빼는 것이 좋습니다.",
        question5: "응답을 Google Sheets나 Slack으로 보낼 수 있나요?",
        answer5:
          "네, 양식에 대상을 설정하면 가능합니다. Slack과 Discord는 웹훅 URL을 사용합니다. Google Sheets는 제출 내용을 받을 수 있도록 배포된 Google Apps Script 엔드포인트가 필요하며, 스프레드시트 링크만으로는 작동하지 않습니다. 웹훅을 사용하거나 응답을 CSV로 내보낼 수도 있습니다. 모든 응답을 CSV나 JSON으로 에이전트가 내보내려면 연결된 파일 저장소가 필요합니다.",
      },
    },
    mail: {
      faq: {
        question1: "Agent-Native Mail은 무엇인가요?",
        answer1:
          "Agent-Native Mail 템플릿은 무료 오픈소스입니다. AI 이메일 어시스턴트를 갖춘 Gmail 이메일 클라이언트입니다. 메시지를 읽고 검색하고, 대화를 요약하고, 답장을 작성하고, 받은편지함이나 AI 에이전트를 통해 이메일을 정리할 수 있습니다.",
        question2: "Mail이 기존 Gmail 계정과 연동되나요?",
        answer2:
          "네. 기존 Gmail 계정을 연결하면 Mail을 통해 이메일을 읽고 보낼 수 있습니다. 여러 Gmail 계정을 연결해 한 번에 검색할 수도 있습니다. Mail은 새 이메일 주소를 제공하지 않으며, 현재는 Outlook이나 다른 이메일 제공업체가 아닌 Gmail을 지원합니다.",
        question3: "AI 에이전트가 제 승인 없이 이메일을 보내나요?",
        answer3:
          "채팅에서 AI 에이전트에게 이메일 발송을 요청하면 사용자의 승인이 필요합니다. 자동화로 트리거된 발송도 Mail 설정에서 자동 발송을 명시적으로 활성화하지 않는 한 승인이 필요합니다. 발송하기 전에 초안을 검토하고 수정할 수 있습니다.",
        question4: "AI가 제 받은편지함을 자동으로 정리할 수 있나요?",
        answer4:
          "네. 자연어로 규칙을 만들어 수신 메시지에 라벨을 지정하거나, 보관하거나, 별표를 표시하거나, 읽음으로 표시할 수 있습니다. Mail은 발신자나 제목 같은 조건에 대해 기본 Gmail 필터도 지원합니다. Gmail 필터는 Gmail에서 실행되므로 Mail을 닫아도 계속 작동합니다.",
        question5: "팀원이 저를 대신해 검토용 이메일을 준비할 수 있나요?",
        answer5:
          "네. 팀원이 초안을 요청하면 사용자의 검토 대기열에 표시됩니다. 이를 열어 메시지를 수정하고 준비되면 발송하면 됩니다. 요청한 사람이 사용자를 대신해 발송할 수는 없으며, 초안 소유자나 조직 관리자가 발송을 관리합니다.",
      },
      s001: "Mail 템플릿 스크린샷",
      heroEyebrow: "Mail",
      heroTitle: "Jev로 받은편지함을 원하는 대로 관리하세요",
      heroDescription:
        "Jev에게 자연어로 중요한 항목을 알려 주세요. 사람이 작성한 GitHub 댓글은 남기고, 매니저의 메일은 우선 표시하며, 봇 알림은 정리하고, 피드백을 통해 학습합니다.",
      heroCta: "받은편지함 관리하기",
      mobileArchiveToast: "봇 알림 1,167개 보관 · PR 댓글 4개 유지",
      useCasesHeading: "Jev가 더 똑똑하게 관리하는 받은편지함",
      useCasesBody:
        "자연어로 규칙을 설정하세요. Jev가 중요한 사람과 대화를 우선 처리하고, 알맞은 라벨을 붙이며, 반복되는 메일은 도착 즉시 보관합니다.",
      useCase1Title: "사람의 답장은 남기고 봇 알림은 정리하세요",
      useCase1Body:
        "Jev에게 중요한 것이 무엇인지 알려주세요. 사람이 작성한 GitHub 풀 리퀘스트 댓글은 Product에 남기고, 봇 알림은 보관하며, 매니저의 메일은 Important로 옮깁니다. 프롬프트로 규칙을 조정하고 피드백으로 스팸 필터도 개선하세요.",
      useCase2Title: "모든 메일에 딱 맞는 라벨을",
      useCase2Body:
        "Jev는 키워드만이 아니라 대화의 의미를 바탕으로 라벨을 붙여 고객 메모, 영수증, 조사 메일을 알맞은 곳에 정리합니다.",
      useCase3Title: "일상적인 작업을 자동화하세요",
      useCase3Body:
        "백그라운드에서 새 메일에 라벨을 지정하거나 보관하도록 규칙을 설정한 다음 원할 때마다 실행 기록을 검토하세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "이메일을 읽고, 쓰고, 정리하는 데 필요한 모든 것",
      feature1Title: "우선순위 정렬",
      feature1Body:
        "긴급성과 상황에 따라 들어오는 스레드의 순위를 지정하여 마감일과 응답을 기다리는 사람이 상위에 오도록 합니다.",
      feature2Title: "상황별 AI 라벨",
      feature2Body:
        "대화 내용에 따라 메시지를 분류한 다음 유사한 메일이 도착하면 그룹화하여 보관하세요.",
      feature3Title: "상담원 중심 받은 편지함",
      feature3Body:
        "상담원에게 현재 보고 있는 받은편지함에서 검색, 요약, 라벨 지정, 보관, 별표 표시 또는 답변 준비를 요청하세요.",
      feature4Title: "백그라운드 자동화",
      feature4Body:
        "들어오는 메시지에 일반 언어 규칙을 적용하고 Mail이 수행한 작업을 검사합니다.",
      feature5Title: "보내기 전에 검토하세요",
      feature5Body:
        "상담원에게 답변 초안을 작성하거나 수정하도록 한 다음 받은편지함에서 나가기 전에 검토하고 편집하세요.",
      feature6Title: "피드백을 통해 배우는 스팸 필터",
      feature6Body:
        "잘못 필터링된 메일은 필요한 메일로 표시하고, 원치 않는 메일은 신고하세요. Jev가 수정 사항을 학습해 비슷한 메일에도 적용합니다.",
      finalCtaHeading: "다음 이메일부터 시작해 보세요",
      finalCtaBody:
        "대화를 열고 AI 에이전트에게 요약이나 답장 초안을 요청해 보세요.",
      finalCtaButton: "받은편지함 관리하기",
      s002: "키보드 우선",
      s003: "받은편지함 분류",
      s004: "조회수",
      s005: "맞춤형",
      s006: "모든 템플릿",
      s007Primary: "Superhuman 및 Gmail에 대한",
      s007Secondary: "오픈 소스 대안",
      s008: "사용해 보기",
      s009: "호스팅된 데모는 Gmail 액세스를 위해 Agent-Native의 공유 Google 앱을 사용하므로 Google은 계속하기 전에 확인을 요청할 수 있습니다. 자신의 Google OAuth 클라이언트를 사용하려면 로컬에서 실행하세요.",
      s010: "당신이 할 수 있는 일",
      s011: "귀하의 이메일 클라이언트를 귀하가 완전히 소유한 AI 기반 받은 편지함으로 교체하는 데 필요한 모든 것입니다.",
      s012: "키보드 단축키",
      s013: "AI 분류",
      s014: "상담원은 받은 편지함을 읽고, 중요한 내용을 파악하고, 답장을 작성하고, 일상적인 이메일을 자동으로 처리합니다. 자동 라벨 지정 및 자동 보관을 위한 자동화를 설정하세요.",
      s015: "스마트 검색",
      s016: '받은편지함 전체에서 자연어 검색이 가능합니다. "예산에 관한 지난주 이메일"이 제대로 작동합니다.',
      s017: "자기 개선",
      s018: "에이전트가 앱 자체를 수정합니다. Need a custom folder, filter, or automation? 그냥 물어보세요.",
      s019: "AI-전동 받은 편지함 관리",
      s020: "에이전트가 어려운 작업(분류, 라벨 지정, 보관, 자연어 지침에 따른 응답 초안)을 수행하도록 하세요.",
      s021: "자동 라벨 지정, 우선순위 정렬 및 자동 보관 규칙",
      s022: "AI-일상적인 메시지에 대한 초안 답장",
      s023: "스레드 요약 및 작업 항목",
      s024: "키보드 우선 작성",
      s025: "생각하는 속도로 이메일을 작성하고 보내세요. Full keyboard navigation, Notion-style shortcuts, and AI-assisted drafting.",
      s026: "한 번에 여러 이메일을 작성할 수 있는 여러 초안 탭",
      s027: "AI은 짧은 초안을 전체 이메일로 확장합니다.",
      s028: "나중에 보내기, 일시중지, 후속 알림 보내기",
      s029: "에이전트 기반 이메일 워크플로",
      s030: "The agent reads, drafts, and organizes your email through natural language. 모든 워크플로는 검사하고 확장할 수 있는 스크립트입니다.",
      s031: '"이번 주에 읽지 않은 이메일을 요약해 줘"',
      s032: '"투자자 업데이트 스레드에 대한 답변 초안 작성"',
      s033: '"7일이 지난 모든 뉴스레터 보관"',
      s034: '"내 답장을 기다리는 모든 이메일을 찾아보세요"',
      s035: "비교 방법",
      s036: "키보드 단축키",
      s037: "기본",
      s038: "우수",
      s039: "완전히 사용자 정의 가능",
      s040: "AI 지원",
      s041: "스마트 작성",
      s042: "AI 답변",
      s043: "전체 에이전트: 분류, 초안, 자동화",
      s044: "맞춤화",
      s045: "설정만",
      s046: "테마만",
      s047: "전체 소스 코드",
      s048: "데이터 소유권",
      s049: "Google의 서버",
      s050: "공급업체 호스팅",
      s051: "당신은 코드를 소유하고 있습니다",
      s052: "가격",
      s053: "무료 / 작업 공간",
      s054: "사용자당 $30/월",
      s055: "무료 및 오픈 소스",
      s056: "몇 분 안에 시작하세요",
      s057: "템플릿에서 시작하고, 이메일 제공업체를 연결하고, AI을(를) 사용하여 받은편지함 관리를 시작하세요.",
      s058: "문서 읽기",
      s059: "모든 템플릿 보기",
      s060: "호스팅 데모 참고",
    },
    plan: {
      faq: {
        question1: "Agent-Native Plans는 무엇인가요?",
        answer1:
          "Agent-Native Plans는 AI 코딩 에이전트를 위한 무료 오픈소스 시각적 계획 도구입니다. 다이어그램, 와이어프레임, 주석이 달린 코드, 댓글로 구현 계획을 검토하거나 완료된 변경 사항의 시각적 요약을 만들 수 있습니다.",
        question2: "Plans를 코딩 에이전트와 함께 사용하려면 어떻게 하나요?",
        answer2:
          "`npx @agent-native/core@latest skills add visual-plan` 명령으로 계획 스킬과 커넥터를 설치한 다음, 사용 중인 클라이언트에 맞는 인증 단계를 완료하세요. 설치 가이드는 Claude Code와 Codex를 포함한 클라이언트를 다룹니다. 에이전트에게 시각적 구현 계획을 요청하려면 `/visual-plan`을 사용하세요.",
        question3: "에이전트가 제 댓글을 바탕으로 계획을 수정할 수 있나요?",
        answer3:
          "네. 텍스트에 댓글을 남기거나 시각 자료에 고정한 다음, 에이전트에게 피드백을 읽고 반영해 달라고 요청하세요. 에이전트는 계획을 업데이트하고 검토 스레드에 답글을 달 수 있습니다. 다만 이는 검토 과정을 지원하는 기능일 뿐, 에이전트가 코드를 변경하는 것을 자동으로 막지는 않습니다.",
        question4: "이미 작성된 코드를 검토하는 데 Plans를 사용할 수 있나요?",
        answer4:
          "네. pull request, commit, branch, diff와 함께 `/visual-recap`을 사용하면 변경 사항에 대한 시각적 설명을 받을 수 있습니다. 이 요약을 참고해 실제 코드와 테스트를 검토하세요.",
        question5: "계획은 어디에 저장되고, 다른 사람과 공유할 수 있나요?",
        answer5:
          "기본 설치는 에이전트를 호스팅된 Plans 앱에 연결합니다. 새로 만든 호스팅 계획은 공유하기 전까지 비공개로 유지됩니다. 팀원은 공유된 계획을 브라우저에서 검토할 수 있으며, 댓글을 남기려면 계정이 필요합니다. 설정 가이드를 통해 로컬 워크플로도 사용할 수 있습니다.",
      },
      s001: "Plans 템플릿 스크린샷",
      heroEyebrow: "Plans",
      heroTitle: "AI 코딩 에이전트가 만들려는 것 미리 보기",
      heroDescription:
        "Plans는 다이어그램, 와이어프레임, 주석이 달린 코드로 코딩 에이전트의 접근 방식을 검토하고 피드백을 주고 코드 변경 사항을 이해할 수 있는 무료 오픈소스 시각적 계획 도구입니다.",
      heroCta: "시각적으로 계획하기",
      useCasesHeading: "Plans로 무엇을 할 수 있나요?",
      useCasesBody:
        "구현 방식을 검토하거나, 인터페이스를 함께 살펴보거나, AI 코딩 에이전트와 함께 완료된 변경 사항을 이해해 보세요.",
      useCase1Title: "구현 전에 아키텍처 검토하기",
      useCase1Body:
        "코딩 에이전트에게 제안된 기능이나 리팩터링을 다이어그램으로 그려 달라고 요청하세요. 코드를 변경하기 전에 데이터 흐름, 의존성, 실패 지점을 확인할 수 있습니다.",
      useCase2Title: "인터페이스 변경 사항 함께 검토하기",
      useCase2Body:
        "코딩 에이전트와 함께 제안된 화면과 사용자 흐름을 검토하세요. 빠진 상태나 인터랙션을 지적하고 계획을 수정하도록 요청할 수 있습니다.",
      useCase3Title: "완료된 코드 변경 사항 이해하기",
      useCase3Body:
        "코딩 에이전트에게 pull request, commit, branch에 대한 시각적 요약을 요청하세요. 동작 변경 사항과 영향을 받은 파일을 검토할 수 있습니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "시각화하고, 검토하고, 논의하는 데 필요한 모든 것",
      feature1Title: "아키텍처 다이어그램",
      feature1Body:
        "계획 안에서 요청 흐름, 시스템 관계, 데이터 모델을 보여주세요. 접근 방식이 바뀌면 AI 코딩 에이전트에게 다이어그램을 업데이트해 달라고 요청하세요.",
      feature2Title: "와이어프레임과 프로토타입",
      feature2Body:
        "구현 계획과 함께 화면 레이아웃과 인터랙티브 프로토타입 옵션을 검토하세요. 에이전트에게 빌드를 요청하기 전에 제안된 인터페이스에 피드백을 남길 수 있습니다.",
      feature3Title: "주석이 달린 코드 설명",
      feature3Body:
        "줄 단위 메모와 변경 설명이 담긴 소스 파일을 읽어보세요. 파일 트리로 제안된 작업이 코드베이스 어디에 들어가는지 확인할 수 있습니다.",
      feature4Title: "댓글과 주석",
      feature4Body:
        "텍스트에 댓글을 달거나 시각 자료의 특정 위치에 피드백을 고정하세요. 질문을 에이전트나 팀원에게 바로 전달할 수 있습니다.",
      feature5Title: "시각적 코드 요약",
      feature5Body:
        "`/visual-recap`을 사용해 기존 pull request, commit, branch, diff를 다이어그램과 변경 설명이 담긴 요약 자료로 바꿔보세요.",
      feature6Title: "공유와 내보내기",
      feature6Body:
        "팀원이 브라우저에서 검토할 수 있도록 계획을 공유하세요. 별도 사본이 필요하면 HTML, Markdown, JSON, MDX로 내보낼 수 있습니다.",
      finalCtaHeading: "다음 코딩 작업을 시각적으로 검토하세요",
      finalCtaBody:
        "에이전트에게 계획을 요청하고, 세부 사항을 함께 검토해 보세요.",
      finalCtaButton: "시각적으로 계획하기",
    },
    slides: {
      s001: "Slides 템플릿 스크린샷",
      heroEyebrow: "Slides",
      heroTitle: "AI 에이전트로 프레젠테이션 만들기",
      heroDescription:
        "Slides는 무료 오픈소스 AI 프레젠테이션 제작 도구로, 아이디어와 참고 자료로 브랜드에 맞는 덱을 만들고 슬라이드는 직접 편집할 수 있습니다.",
      heroCta: "덱 만들기",
      useCasesHeading: "Slides로 무엇을 할 수 있나요?",
      useCasesBody:
        "피치를 준비하거나, 계획을 발표하거나, 업무 업데이트를 공유해 보세요. 자료와 대상 청중을 AI 에이전트에게 전달하세요.",
      useCase1Title: "영업 및 피치 덱 만들기",
      useCase1Body:
        "제품 소개 자료를 잠재 고객이나 투자자를 위한 덱으로 바꿔 보세요. 발표 대상에 맞게 스토리를 조정하세요.",
      useCase2Title: "계획과 전략 발표하기",
      useCase2Body:
        "전략 브리핑이나 출시 계획을 AI 에이전트에게 전달해, 방향과 다음 단계를 설명하는 슬라이드로 정리하도록 하세요.",
      useCase3Title: "업무 업데이트 공유하기",
      useCase3Body:
        "프로젝트 메모나 성과 보고서를 진행 상황을 보여주고 결과를 설명하며 주의가 필요한 부분을 강조하는 프레젠테이션으로 바꿔 보세요.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "만들고, 편집하고, 발표하는 데 필요한 모든 것",
      feature1Title: "AI 프레젠테이션 생성",
      feature1Body:
        "프롬프트, 문서 또는 참고 덱으로 시작하세요. 주제와 대상 청중을 AI 에이전트에게 전달하면 이를 중심으로 프레젠테이션을 만들어 줍니다.",
      feature2Title: "AI 및 비주얼 편집",
      feature2Body:
        "텍스트를 선택해 AI 에이전트가 수정하도록 하거나, 슬라이드에서 텍스트, 레이아웃, 스타일을 직접 편집하세요.",
      feature3Title: "재사용 가능한 브랜드 스타일",
      feature3Body:
        "색상, 글꼴, 로고를 디자인 시스템에 저장하세요. 여러 덱에 적용해 프레젠테이션이 항상 브랜드와 일관되도록 유지하세요.",
      feature4Title: "이미지와 로고",
      feature4Body:
        "AI 에이전트에게 이미지를 생성하거나, 사진을 찾거나, 회사 로고를 검색해 슬라이드에 사용하도록 요청하세요.",
      feature5Title: "팀 협업",
      feature5Body:
        "팀원들과 함께 덱을 작업하고, 특정 슬라이드에 댓글을 남기고, 필요할 때 이전 버전으로 복원하세요.",
      feature6Title: "발표와 내보내기",
      feature6Body:
        "발표자 노트와 함께 전체 화면으로 발표하거나, 보기 링크를 공유하거나, 덱을 PowerPoint 파일로 내보내세요.",
      finalCtaHeading: "다음 프레젠테이션을 시작하세요",
      finalCtaBody: "아이디어, 브리핑, 또는 기존 덱을 가져와 보세요.",
      finalCtaButton: "덱 만들기",
      s002: "설명하다",
      s003: "생성",
      s004: "구체화",
      s005: "모든 템플릿",
      s006Primary: "AI 에이전트가 만드는 슬라이드.",
      s006Secondary: "브랜드에 맞고 편집 가능",
      s007: "AI 에이전트로 브랜드에 맞는 프레젠테이션을 생성하고, 슬라이드는 직접 편집한 뒤 어디로든 내보내세요.",
      s008: "사용해 보기",
      s009: "작동 원리",
      s010: "필요한 모든 것",
      s011: "AI이 내장된 완전한 프레젠테이션 스튜디오입니다.",
      s012: "미리 제작된 슬라이드 레이아웃",
      s013: "기본 제공되는 슬라이드 템플릿을 사용하세요. 직접 슬라이드 템플릿을 만들어 나중에 다시 사용할 수도 있습니다.",
      s014: "비주얼 + 코드 편집",
      s015: "스타일을 편집하려면 클릭하고, 텍스트를 보려면 두 번 클릭하세요. 모든 권한을 얻으려면 원시 HTML로 전환하세요.",
      s016: "매딠없는 이미지 생성",
      s017: "스타일과 브랜드 가이드라인을 참조하세요. Gemini AI가 생성한 옵션 중에서 골라보세요.",
      s018: "로고 및 이미지 검색",
      s019: "Logo.dev 또는 Brandfetch를 통해 회사 로고를 검색하세요. Google 스톡 사진용 이미지.",
      s020: "드래그 앤 드롭 재정렬",
      s021: "Reorder slides in the sidebar. 마우스 오버 작업으로 복제하거나 삭제하세요.",
      s022: "프레젠테이션 모드",
      s023: "키보드 탐색 기능, 자동 숨기기 컨트롤, 발표자 노트가 포함된 전체 화면입니다.",
      s024: "공유 및 협업",
      s025: "읽기 전용 프레젠테이션 액세스를 위한 공유 링크를 생성합니다. Full undo/redo history with labeled entries.",
      s026: "읽기 전용 액세스로 링크 공유",
      s027: "전체 기록을 포함한 Cmd+Z 실행 취소/다시 실행",
      s028: "기록의 특정 지점으로 이동",
      s029: "대화 개선",
      s030: "상담원이 슬라이드를 직접 편집하고 UI은 폴링 동기화를 통해 새로고침됩니다.",
      s031: '"제목을 크게 만들어주세요"',
      s032: '"슬라이드 3에 차트 추가"',
      s033: '"색 구성표를 파란색으로 변경하세요"',
      s034: '"슬라이드 5에 발표자 노트 추가"',
      s035: "비교 방법",
      s036: "AI 슬라이드 생성기",
      s037: "비주얼 편집기",
      s038: "예, 템플릿 바인딩",
      s039: "제한 / 없음",
      s040: "비주얼 + 코드 + 에이전트",
      s041: "AI세대",
      s042: "기본 / 없음",
      s043: "원샷, 고정식",
      s044: "반복적, 대화형",
      s045: "이미지 생성",
      s046: "기본",
      s047: "맞춤화",
      s048: "테마만",
      s049: "프롬프트만",
      s050: "전체 소스 코드",
      s051: "가격",
      s052: "무료 / 좌석별",
      s053: "구독",
      s054: "무료 및 오픈 소스",
      s055: "지금 슬라이드 덱 만들기",
      s056: "디자인 취향과 프롬프트를 선택해 시작하세요. 언제나 무료입니다.",
      s057: "문서 읽기",
      s058: "모든 템플릿 보기",
      faq: {
        question1: "Agent-Native Slides란 무엇인가요?",
        answer1:
          "Agent-Native Slides는 무료 오픈소스 AI 프레젠테이션 제작 도구입니다. AI 에이전트로 아이디어와 참고 자료를 바탕으로 브랜드에 맞는 덱을 만든 다음, 슬라이드를 직접 편집하거나 발표하거나 PowerPoint로 내보낼 수 있습니다.",
        question2: "AI가 생성한 후에도 슬라이드를 편집할 수 있나요?",
        answer2:
          "네. 비주얼 편집기에서 텍스트, 레이아웃, 스타일을 직접 편집하거나, AI 에이전트에게 선택한 슬라이드를 수정하도록 요청할 수 있습니다. 첫 초안 이후에도 프레젠테이션을 계속 다듬을 수 있습니다.",
        question3: "기존 덱이나 문서로 프레젠테이션을 만들 수 있나요?",
        answer3:
          "네. 덱이나 문서를 새 프레젠테이션의 참고 자료로 첨부하세요. 기존 덱 자체를 작업하려면 명시적으로 가져와야 합니다. 가져온 슬라이드에 레이아웃 변경이나 이미지 누락이 없는지 확인하세요.",
        question4: "내 브랜드 색상, 글꼴, 로고를 사용할 수 있나요?",
        answer4:
          "네. 브랜드의 색상, 타이포그래피, 로고가 담긴 디자인 시스템을 적용하고 여러 덱에서 재사용하세요. AI 에이전트의 디자인 선택을 안내할 참고용 프레젠테이션을 제공할 수도 있습니다.",
        question5:
          "내 프레젠테이션을 PowerPoint나 Google 프레젠테이션에서 사용할 수 있나요?",
        answer5:
          "PPTX 파일을 내보내 PowerPoint에서 열어 보세요. Google 프레젠테이션에서 사용하려면 그곳에 해당 파일을 가져오세요. 편집기마다 다르게 표시될 수 있으니 내보낸 후 글꼴과 레이아웃을 확인하세요.",
      },
      howItWorksDescribe:
        "주제, 대상, 어조를 설명하세요. 참고용 슬라이드 덱을 첨부하세요. UI 또는 자체 AI 워크플로에서 시작하세요.",
      signInIntegration:
        "로그인하면 웹훅, MCP 또는 A2A 통합을 통해 Slides에 액세스할 수 있습니다.",
      signIn: "로그인",
      tryNow: {
        step: "{{total}}단계 중 {{current}}단계",
        q1: "어떤 종류의 슬라이드 덱이 필요하세요?",
        q1Pitch: "투자자 피치 덱",
        q1Sales: "고객 영업 프레젠테이션",
        q1Talk: "강연 또는 수업용 자료",
        q1Other: "기타",
        q1OtherPlaceholder: "어떤 종류의 덱인지 설명해 주세요",
        q2Pitch: "어떤 회사이고 얼마를 유치하나요?",
        q2Sales: "무엇을 누구에게 판매하나요?",
        q2Talk: "강연 주제와 청중은 누구인가요?",
        q2Other: "덱에 어떤 내용을 담아야 하나요?",
        q2Detail: "메모를 입력하거나 웹사이트 URL만 알려주세요",
        q2Placeholder: "메모 또는 https://example.com",
        q3: "참고할 스타일을 알려주세요",
        q3Detail: "맞추고 싶은 웹사이트를 붙여넣거나 분위기를 선택하세요",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "웹사이트가 없나요? 분위기를 선택하세요",
        q3VibeMinimal: "미니멀하고 에디토리얼한",
        q3VibeBold: "과감하고 고대비의",
        q3VibeWarm: "따뜻하고 인간적인",
        q3VibeTechnical: "기술적이고 데이터 중심의",
        answerAction: "프롬프트에 추가",
        composerLabel: "내 프롬프트",
        composerPlaceholder: "원하는 덱을 설명하거나 위의 질문에 답해 주세요.",
        promptTip: "프롬프트 팁",
        promptPlaceholder:
          "구체적으로 작성하세요. 누구를 위한 것인지 말하고, 노트를 붙여넣거나, 참고할 웹사이트 디자인을 알려주세요...",
        submit: "덱 생성하기",
        readyHint: "프롬프트가 준비되었습니다. 에이전트에게 보내세요.",
        promptDeck: "{{deck}}을(를) 만들어 주세요.",
        promptSubject: "다음 내용을 다뤄야 합니다: {{subject}}",
        promptStyleSite: "{{style}}의 룩 앤 필을 맞춰 주세요.",
        promptStyleVibe: "스타일: {{style}}.",
        promptClose:
          "발표자 노트를 포함해 전체 덱을 작성한 다음 개요를 설명해 주세요.",
        deckPitch: "투자자 피치 덱",
        deckSales: "고객 영업 프레젠테이션",
        deckTalk: "강연용 보조 덱",
        designReference: "디자인 참고 자료",
        websiteUrl: "웹사이트 URL",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "웹사이트 살펴보기",
        crawlError:
          "이 사이트를 살펴볼 수 없습니다. 자동 접근을 차단하고 있을 수 있습니다. 다른 URL을 사용하거나 디자인 참고 자료를 업로드해 주세요.",
        or: "또는",
        uploadDesignReference: "디자인 참고 자료 업로드",
        importDesignSystem: "디자인 시스템 가져오기",
        loginDesignSystems: "로그인하여 디자인 시스템을 관리하세요.",
        promptCreatePrefix: "다음 유형의",
        deckTypeLabel: "덱 유형",
        deckCapitalRaise: "자금 조달",
        deckOfferingMemorandum: "오퍼링 메모랜덤",
        deckB2bSales: "B2B 영업 피치",
        deckTeamMeeting: "팀 회의 안건",
        deckLiveTalk: "라이브 강연 보조",
        promptDeckFor: "덱을 만들어 주세요. 주제:",
        promptTextShouldBe: "텍스트는",
        textAmountLabel: "텍스트 분량",
        textMinimal: "최소한으로",
        textBrief: "간결하게",
        textThorough: "상세하게",
        findingTitle: "제목",
        findingDescription: "설명",
        findingColors: "색상",
        findingFonts: "글꼴",
        findingPrimaryColor: "기본 색상",
        findingAccentColor: "강조 색상",
        findingHeadingFont: "제목 글꼴",
        findingBodyFont: "본문 글꼴",
        styleGuidePrefix: "다음 사이트를 위한 스타일 가이드:",
      },
    },
    chat: {
      faq: {
        question1: "Agent-Native Chat란 무엇인가요?",
        answer1:
          "Agent-Native Chat은 개발자를 위한 무료 오픈소스 AI 채팅 앱 기반입니다. 저장된 스레드, 에이전트 채팅 인터페이스, 인증, 공유 actions, 실시간 동기화를 제공합니다. 애플리케이션에 맞는 도메인별 데이터와 동작은 직접 추가합니다.",
        question2: "Chat은 완성된 AI 어시스턴트인가요?",
        answer2:
          "Chat은 동작하는 대화형 인터페이스와 그 기반이 되는 프레임워크를 제공합니다. 예시 action이 포함되어 있지만, 비즈니스 워크플로와 provider 연동은 직접 구현하고 설정해야 합니다.",
        question3: "채팅 인터페이스 외에 화면을 추가할 수 있나요?",
        answer3:
          "네. 워크플로에 필요한 목록, 대기열, 편집기 등 다른 화면을 위한 라우트와 컴포넌트를 추가하세요. 에이전트가 사용하는 것과 동일한 actions 및 애플리케이션 데이터에 연결하면 됩니다.",
        question4: "Chat에 제 비즈니스 도구와의 연동이 포함되어 있나요?",
        answer4:
          "이 최소 템플릿에는 도메인별 provider 연동이 포함되어 있지 않습니다. 앱에 필요한 연결과 접근 규칙을 직접 추가하세요. 워크플로에 이미 맞는 Agent-Native 앱이 있다면, 그 템플릿이 더 적합한 출발점일 수 있습니다.",
        question5: "제 버전으로 커스터마이즈해서 배포할 수 있나요?",
        answer5:
          "네. CLI로 복사본을 만들고 actions, 데이터, 인터페이스를 추가한 뒤 애플리케이션을 배포하세요. 환경에 맞게 인증과 provider 접근을 설정하고, 사용자와 공유하기 전에 추가한 워크플로를 테스트하세요.",
      },
      s001: "Chat 앱 스크린샷",
      heroEyebrow: "Chat",
      heroTitle: "나만의 AI 채팅 앱 만들기",
      heroDescription:
        "내구성 있는 스레드, 인증, 공유 작업, 자체 도구와 화면으로 확장할 수 있는 에이전트를 갖춘 무료 오픈 소스 채팅 시작 프로그램입니다.",
      heroCta: "채팅 앱 만들기",
      heroSecondaryCta: "Chat 열기",
      useCasesHeading: "대화를 작업 도우미로 전환",
      useCasesBody:
        "에이전트가 질문에 답하고 작업을 진행할 수 있도록 하는 작업, 데이터, 화면을 추가하세요.",
      useCase1Title: "팀의 상황에 맞게 질문에 답하세요.",
      useCase1Body:
        "작업을 통해 앱에 필요한 소스를 연결한 다음 에이전트가 메모, 파일 및 프로젝트 세부 정보를 하나의 응답으로 가져오도록 합니다.",
      useCase2Title: "상담원이 행동할 수 있는 도구를 제공하세요",
      useCase2Body:
        "채팅에서 워크플로의 프로토타입을 만들고, 정의한 작업을 호출하고, 에이전트가 각 단계를 처리하는 방법을 구체화하세요.",
      useCase3Title: "결과를 유용하게 만들기",
      useCase3Body:
        "공개 에이전트는 대기열, 테이블 또는 편집기에서 작업하므로 사람들은 동일한 공유 데이터를 검사하고 계속할 수 있습니다.",
      keyFeaturesEyebrow: "주요 기능",
      keyFeaturesHeading: "에이전트와 그 인터페이스를 위한 출발점",
      feature1Title: "지속 가능한 대화",
      feature1Body:
        "포함된 기록 사이드바에서 스레드를 생성하고, 다시 열고, 이름을 바꾸고, 고정하고, 보관할 수 있습니다.",
      feature2Title: "전체 페이지 상담원 채팅",
      feature2Body:
        "채팅 화면과 런타임으로 시작하여 고유한 지침, 도구 및 워크플로를 준비하세요.",
      feature3Title: "자신만의 서비스를 연결하세요",
      feature3Body:
        "Granola, Linear, Drive 또는 Notion과 같은 도구에 대한 공급자 작업 및 연결 흐름을 추가합니다. 스타터는 해당 통합을 앱에 그대로 둡니다.",
      feature4Title: "공유 작업",
      feature4Body:
        "에이전트 도구와 인터페이스 작업을 동일한 작업 표면에 유지합니다.",
      feature5Title: "라이브 작업공간 상태",
      feature5Body:
        "사용자와 상담원에 대해 현재 탐색 및 선택한 작업을 동기화된 상태로 유지합니다.",
      feature6Title: "맞춤형 화면",
      feature6Body:
        "대화에 대기열, 편집기 또는 기타 도메인 인터페이스가 필요한 경우 집중 보기를 추가하세요.",
      finalCtaHeading: "첫 에이전트 워크플로 만들기",
      finalCtaBody: "복사본을 만들고 사용자에게 필요한 첫 action을 추가하세요.",
      finalCtaButton: "채팅 앱 만들기",
    },
  },
  skillsPage: {
    metaTitle:
      "Agent Skills - 코딩 에이전트를 위한 Visual Plan, Visual Recap, Visual Edit",
    metaDescription:
      "코딩 에이전트가 시각적 계획, PR 요약, 로컬 시각적 편집을 사용할 수 있도록 Agent-Native 앱 기반 스킬을 설치합니다.",
    metaOgDescription:
      "호스팅, 검사, 커스터마이즈가 가능한 Agent-Native 앱으로 코딩 에이전트에 슬래시 명령을 추가하세요.",
    metaKeywords:
      "agent skills, visual plan, visual recap, visual edit, 코딩 에이전트, Claude Code, Codex, PR 리뷰, 계획, agent-native",
    heroTitle: "코딩 에이전트에 새로운 능력을 더하세요",
    heroBody:
      "완전히 커스터마이즈할 수 있는 Agent-Native 앱 기반 스킬을 설치하세요. 구현 전 시각적 계획, 변경 후 시각적 PR 요약, 로컬 UI 흐름의 시각적 편집을 제공합니다.",
    sectionTitle: "코딩 에이전트를 위한 앱 기반 스킬",
    sectionBody:
      "호스팅된 공유 앱 링크, 로컬 파일 또는 자체 호스팅/커스텀 앱을 사용할 수 있으며, 에이전트는 필요한 지침과 해당 MCP 표면을 받습니다.",
    ctaBody:
      "Claude Code, Codex, Cursor, Pi, OpenCode, GitHub Copilot / VS Code 및 유사한 코딩 에이전트에서 작동합니다.",
    readVisualPlansDocs: "Visual Plans 문서 읽기",
    browseTemplates: "템플릿 둘러보기",
    visualPlan: {
      name: "시각적 계획",
      tagline: "코드 작성 전 검토",
      description:
        "코딩 작업을 다이어그램, 파일 메모, 선택적 UI 스케치가 포함된 공유 가능한 계획으로 바꿉니다.",
      feature1: "변경이 적용되기 전에 구현 형태를 확인",
      feature2: "댓글, 수정, 승인 또는 인계",
      videoAriaLabel: "Visual Plan 스킬 데모 비디오",
    },
    visualRecap: {
      name: "시각적 요약",
      tagline: "변경 후 검토",
      description:
        "PR 또는 git diff를 무엇이 왜 바뀌었는지 보여 주는 공유 가능한 요약으로 바꿉니다.",
      feature1: "스키마, API, 파일 변경을 요약",
      feature2: "선택적으로 고정 PR 댓글 게시",
      videoAriaLabel: "Visual Recap 스킬 데모 비디오",
    },
    visualEdit: {
      name: "시각적 편집",
      tagline: "로컬 UI 흐름 편집",
      description:
        "실행 중인 localhost 앱을 Design에서 URL 기반 화면으로 열어 시각적으로 검토하고 편집합니다.",
      feature1: "정렬된 URL로 다중 화면 흐름 배치",
      feature2: "라이브 라우트 상태를 검사, 복제, 개선",
      videoAriaLabel: "Visual Edit 스킬 데모 비디오",
    },
  },
  downloadPage: {
    metaTitle: "Agent-Native 데스크톱 다운로드",
    metaDescription:
      "오픈소스 앱을 설치하고 모드로 맞춤 설정하세요. Mac, Windows, Linux용 데스크톱 앱의 출시 여부를 확인하세요.",
    getApp: "{{app}} 받기",
    alreadyInstalled: "이미 Agent-Native를 설치하셨나요?",
    makeMod: "나만의 모드 만들기",
    pickModApp: "모드를 열고 {{app}}에서 ‘모드 만들기’를 선택하세요.",
    pickMod: "모드를 열고 ‘모드 만들기’를 선택한 다음 지원되는 앱을 고르세요.",
    describeMod:
      "에이전트에게 원하는 변경 사항을 설명하고 저장하기 전에 테스트하세요.",
    openMods: "모드 열기",
    setupApp: "나만의 {{app}}",
    setupIntro:
      "**새 기능을 추가**하고 작업 방식에 맞게 {{app}} 앱을 꾸며 보세요.",
    recommended: "추천",
    getVia: "Agent-Native로 받기",
    customizeApp:
      "원하는 내용을 설명해 {{app}}를 맞춤 설정하고 **기능을 추가**하세요.",
    appOnly: "앱만 사용",
    standardWeb: "{{app}} 표준 버전 열기",
    standardWebNote:
      "Agent-Native 맞춤 설정 도구 없이 브라우저에서 {{app}} 앱을 사용하세요.",
    appOnlyNote: "Agent-Native 맞춤 설정 도구 없이 {{app}}를 다운로드하세요.",
    viaTitle: "Agent-Native로 {{app}} 받기",
    viaSetup:
      "먼저 Agent-Native를 설치하세요. 그런 다음 {{app}} 앱을 추가하고 AI에게 원하는 변경 사항을 알려 주세요.",
    finishSetup: "{{app}} 설정 마치기",
    standard: "기본 버전을 원하시나요?",
    downloadFrom: "{{host}}에서 다운로드",
    openListing: "{{app}} 페이지 열기",
    backHere: "그런 다음 여기로 돌아오세요.",
    chooseInstaller: "설치 프로그램 선택",
    openInstaller: "Agent-Native 설치",
    continueApp: "{{app}} 계속하기",
    returnHere: "{{app}} 페이지에서 받기를 선택해 설치하세요.",
    openApp: "Agent-Native에서 {{app}} 열기",
    otherDownloads: "기타 다운로드",
    chooseMac:
      "Mac에서 Apple 메뉴를 열고 ‘이 Mac에 관하여’를 선택하면 칩을 확인할 수 있습니다.",
    downloading: "Agent-Native 다운로드 중",
    mobileTitle: "컴퓨터에서 계속하기",
    shareDesktop: "다운로드 링크 공유",
    mailApp: "메일 앱으로 링크 보내기",
    emailTitle: "데스크톱용 Agent-Native 다운로드",
    emailHint: "이메일 주소를 입력하면 컴퓨터용 다운로드 링크를 보내드립니다.",
    emailSend: "이메일로 링크 받기",
    emailSent: "받은편지함에서 다운로드 링크를 확인하세요.",
    emailError: "링크를 보내지 못했습니다. 나중에 다시 시도해 주세요.",
    emailBusy: "전송 중…",
    emailLimit: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    emailAddress: "이메일 주소",
    afterInstall: "설치 후",
    findApp: "앱 및 모드에서 {{app}} 찾기",
    notAvailable: "사용 불가",
    cached: "저장된 버전 {{version}}을 표시합니다.",
    getNotified: "알림 받기",
    title: "Agent-Native 다운로드",
    body: "Apple Silicon이 탑재된 Mac에서 사용할 수 있습니다. 아래에서 Windows 또는 Linux 대기자 명단에 등록하면 출시 시 이메일로 알려드립니다.",
    bodyWithIntel:
      "Apple Silicon 또는 Intel이 탑재된 Mac에서 사용할 수 있습니다. 아래에서 Windows 또는 Linux 대기자 명단에 등록하면 출시 시 이메일로 알려드립니다.",
    bodyWithLinux:
      "{{mac}}과 Linux에서 사용할 수 있습니다. 아래에서 Windows 대기자 명단에 등록하면 출시 시 이메일로 알려드립니다.",
    bodyAvailable: "{{platforms}}에서 사용할 수 있습니다.",
    windowsEdgeWarning:
      "Edge에서 이 파일이 일반적으로 다운로드되지 않는다는 경고가 표시되면 다운로드에서 파일을 마우스 오른쪽 버튼으로 클릭하고 유지를 선택하세요. 그런 다음 삭제 옆의 메뉴를 열고 그래도 유지를 선택하세요.",
    installWindows:
      "다운로드한 .exe 파일을 열고 설치 프로그램의 안내를 따르세요.",
    installLinux:
      "다운로드한 .AppImage 파일에 chmod +x로 실행 권한을 준 다음 실행하세요.",
    joined: "대기자 명단에 등록되었습니다. 출시 시 이메일로 알려드립니다.",
    openDesktop: "Agent-Native 열기",
    downloadInstaller: "설치 프로그램 다운로드",
    downloadStarted: "다운로드가 시작되었습니다",
    installMac:
      "다운로드한 .dmg 파일을 열고 Agent-Native를 응용 프로그램 폴더로 드래그한 다음 그곳에서 실행하세요.",
    downloadAgain: "작동하지 않았나요? 다시 다운로드해 보세요",
    loadError: "최신 데스크톱 설치 프로그램을 불러올 수 없습니다.",
    mountError:
      "데스크톱 다운로드 페이지가 이 워크스페이스에서 경로를 찾지 못했습니다. 워크스페이스 관리자에게 앱 마운트 구성을 확인해 달라고 요청하세요.",
    checkingRelease: "최신 데스크톱 릴리스를 확인하는 중...",
    retry: "다시 시도",
    unavailable: "이 플랫폼에서는 설치 프로그램을 사용할 수 없습니다",
    allPlatforms: "모든 플랫폼",
    stable: "안정",
    nightly: "Nightly",
    runFromSource: "직접 만들기",
    runFromSourceBody:
      "명령줄에서 Agent-Native 앱을 생성하고 macOS, Windows, Linux에서 로컬로 실행하세요.",
    comingSoon: "곧 공개",
    platforms: {
      mac: {
        primary: "Apple Silicon용 다운로드",
        primaryIntel: "Intel용 다운로드",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Windows (x64)용 다운로드",
        primaryArm64: "Windows (arm64)용 다운로드",
      },
      linux: {
        primary: "Linux (x64)용 다운로드",
        primaryArm64: "Linux (arm64)용 다운로드",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "브랜드 자료",
    title: "Agent-Native 로고",
    body: "기사, 프레젠테이션, 커뮤니티 프로젝트에 사용할 공식 로고와 심볼을 다운로드하세요. SVG 파일은 어떤 크기에서도 선명하며 투명 배경을 지원합니다.",
    horizontal: {
      title: "가로형 로고",
      body: "기사 헤더, 웹사이트, 프레젠테이션 등 가로로 넓은 공간에 권장되는 조합입니다.",
    },
    symbol: {
      title: "심볼",
      body: "단독 심볼은 아바타, 앱 아이콘, 작은 공간에 사용하세요.",
    },
    lightBackground: "밝은 배경용",
    darkBackground: "어두운 배경용",
    downloadSvg: "SVG 다운로드",
    usage: {
      title: "브랜드 사용 안내",
      clear: {
        title: "여백 유지",
        body: "로고의 비율을 유지하고 주변에 충분한 여백을 두세요.",
      },
      contrast: {
        title: "대비에 맞게 선택",
        body: "밝은 배경에는 어두운 버전을, 어두운 배경에는 밝은 버전을 사용하세요.",
      },
      original: {
        title: "원본 아트워크 사용",
        body: "로고나 심볼의 색상을 바꾸거나 자르고, 회전하고, 늘이거나 재배치하지 마세요.",
      },
    },
  },
  legal: {
    lastUpdated: "마지막 업데이트: {{date}}",
    resources: {
      eyebrow: "법률 리소스",
      title: "Agent-Native 법률 리소스",
      intro:
        "Agent-Native 호스팅 애플리케이션과 서비스에 적용되는 독립적인 법률 정책입니다.",
      agentNative: {
        title: "Agent-Native 정책",
        body: "이 페이지들은 공통 정책 체계를 Agent-Native 오픈 소스 프로젝트와 호스팅 예제에 맞게 조정합니다.",
        terms: "Agent-Native 서비스 약관",
        privacy: "Agent-Native 개인정보 처리방침",
      },
      builder: {
        title: "호스팅 서비스 추가 정책",
        body: "허용되는 사용, AI 기능, 플랫폼 규칙, 중지 및 삭제, 저작권, 법 집행기관 요청에 대한 로컬 사본입니다. 영어 버전이 우선합니다.",
      },
      links: {
        terms: "SaaS 서비스 계약",
        privacy: "개인정보 처리방침",
        acceptableUse: "허용 가능한 사용 정책",
        aiTerms: "AI 약관",
        platformRules: "플랫폼 규칙",
        takedown: "중지, 삭제 및 데이터 처리 정책",
        lawEnforcement: "법 집행기관 요청 정책",
      },
      notIncluded: {
        title: "포함되지 않는 상업적 조건",
        body: "Agent-Native에는 유료 요금제나 엔터프라이즈 계약이 없습니다. 엔터프라이즈 SLA, 지원 약관, DPA, 보안 부록, 전문 서비스 약관 및 요금과 같은 상업 자료는 포함되지 않습니다.",
      },
    },
    privacy: {
      eyebrow: "개인 정보 보호 정책",
      title: "Agent-Native 호스팅된 애플리케이션",
      intro:
        "이 정책은 Builder.io이 Agent-Native 호스팅 애플리케이션, 호스팅 템플릿, 데모 및 공식 브라우저 확장 프로그램을 운영할 때 데이터를 수집, 사용, 공유 및 유지하는 방법을 설명합니다.",
      scopeCards: {
        hosted: {
          title: "호스팅된 앱",
          body: "Builder.io이(가) 귀하를 위해 Agent-Native 서비스 또는 호스팅 템플릿을 운영할 때 보장됩니다.",
        },
        openSource: {
          title: "오픈 소스",
          body: "MIT 라이선스가 부여된 소스 코드 자체의 사용에는 적용되지 않습니다.",
        },
        selfHosted: {
          title: "자체 호스팅",
          body: "다른 사람이 운영하는 포크, 사용자 정의 또는 배포에는 적용되지 않습니다.",
        },
      },
      sections: {
        scope: "범위",
        information: "우리가 수집하는 정보",
        cookies: "쿠키 및 분석",
        clipsExtension: "Agent-Native Clips Chrome 확장 프로그램",
        use: "우리가 정보를 사용하는 방법",
        sharing: "공유 및 제3자",
        chromeLimitedUse: "Chrome Web Store 제한된 사용",
        retention: "보유 및 삭제",
        security: "보안",
        changes: "변경사항 및 연락처",
      },
      paragraphs: {
        scope1:
          "Agent-Native은 오픈 소스이며 소스 코드는 MIT 라이선스에 따라 제공됩니다. 이 정책은 Agent-Native 사용자를 위해 Builder.io에서 운영하는 호스팅된 애플리케이션 및 서비스에만 적용됩니다. 포크, 사용자 정의 템플릿, 개인 배포 또는 자체 호스팅 버전을 포함하여 다른 사람의 코드 사용에는 적용되지 않습니다. 자체 배포를 운영하는 경우 자체 데이터 관행 및 개인정보 보호정책에 대한 책임은 귀하에게 있습니다.",
        scope2Prefix:
          "이 정책은 Builder.io의 광범위한 정책을 보완하기 위한 것입니다.",
        scope2Suffix: "Agent-Native 호스팅된 애플리케이션 동작에 대해.",
        cookies:
          "Agent-Native 문서 사이트와 호스팅 애플리케이션은 인증 및 보안, 언어 또는 테마와 같은 기본 설정 저장, 구성된 분석 기술을 위해 필요한 쿠키를 사용할 수 있습니다. 배포 환경에서 구성된 경우 문서 사이트는 Google Analytics 또는 Google Tag Manager를 로드할 수 있으며, 호스팅 서비스는 안정성과 기능 사용량을 측정하기 위해 퍼스트 파티 분석을 사용할 수 있습니다. 호스팅 애플리케이션 콘텐츠를 제3자 광고에 사용하지 않습니다. 브라우저 설정에서 쿠키를 관리할 수 있지만 필요한 쿠키를 비활성화하면 로그인이나 다른 기능을 사용하지 못할 수 있습니다.",
        clips1:
          "Agent-Native Clips Chrome extension는 브라우저 기반 녹화를 시작하는 데 도움이 되며, 활성화되면 브라우저 진단을 클립에 첨부할 수 있습니다. 선택한 캡처 소스, 포함하도록 선택한 카메라 및 마이크 미디어, 활성 탭 제목 및 URL, 확장 프로그램을 호스팅된 Clips에 연결하는 데 필요한 인증 상태를 수집할 수 있습니다.",
        clips2:
          "Developer logs are optional. 활성화되면 확장 프로그램은 수정된 콘솔 메시지, JavaScript 예외를 수집하고 기록이 활성화되는 동안 선택한 탭에서 메서드, URL, 상태, 타이밍 및 실패 세부 정보와 같은 메타데이터 가져오기/XHR을 수집할 수 있습니다. 확장은 요청 본문, 응답 본문, 쿠키 또는 인증 헤더를 수집하도록 설계되지 않았습니다.",
        clipsAnchor:
          "Chrome Web Store 공개의 경우 이 섹션을 확장 개인정보 보호 정책 앵커로 사용하세요.",
        sharing1:
          "우리는 Agent-Native 호스팅된 애플리케이션 데이터를 판매하거나 제3자 광고에 사용하지 않습니다. 당사는 귀하가 사용하는 기능에 해당 서비스가 필요할 때 클라우드 인프라, 스토리지, 인증, 이메일, 관찰 가능성, AI 및 전사 제공업체와 같은 호스팅 서비스 운영을 돕는 서비스 제공업체와 데이터를 공유합니다.",
        sharing2:
          "통합을 연결하면 호스팅된 앱은 구성 및 공급자의 자체 조건에 따라 해당 공급자와 데이터를 보내거나 해당 공급자로부터 데이터를 받을 수 있습니다. 또한 보안, 남용 방지, 법률 준수 또는 사용자와 서비스 보호를 위해 필요한 경우 정보를 공개할 수도 있습니다.",
        chromeLimitedUse:
          "Agent-Native Clips Chrome extension의 경우 Chrome extension API에서 받은 정보의 사용은 제한된 사용 요구 사항을 포함하여 Chrome Web Store 사용자 데이터 정책을 준수합니다. 확장 프로그램에서 수집한 브라우저 활동은 광고, 재판매, 신용도 또는 관련 없는 프로파일링이 아닌 사용자 대상 기록 및 진단 워크플로를 제공하는 데 사용됩니다.",
        retention1:
          "당사는 서비스를 제공하고, 작업 공간 기록을 유지하고, 의무를 준수하고, 분쟁을 해결하거나, 신뢰성과 보안을 향상시키는 데 필요한 기간 동안 호스팅된 애플리케이션 데이터를 보관합니다. 사용자는 가능한 경우 관련 애플리케이션 컨트롤을 통해 클립, 문서, 리소스 및 기타 호스팅된 앱 콘텐츠를 삭제할 수 있습니다.",
        retention2:
          "삭제된 콘텐츠는 운영 보존 일정에 따라 제거되기 전까지 제한된 기간 동안 백업, 로그 또는 감사 기록에 남아 있을 수 있습니다.",
        security:
          "당사는 액세스 제어, 전송 암호화, 모니터링 및 운영 보안 관행을 포함하여 호스팅된 애플리케이션 데이터를 보호하기 위해 고안된 합리적인 관리적, 기술적, 조직적 보호 장치를 사용합니다. 어떤 온라인 서비스도 완벽한 보안을 보장할 수 없으므로 사용자는 해당 정보를 호스팅된 애플리케이션과 공유하려는 의도가 아닌 이상 녹음이나 프롬프트에 비밀이나 민감한 정보를 포함하지 않아야 합니다.",
        changes1:
          "Agent-Native 호스팅 애플리케이션이 변경되면 이 정책을 업데이트할 수 있습니다. 페이지 상단의 업데이트 날짜는 정책이 마지막으로 개정된 날짜를 보여줍니다.",
        changes2Prefix:
          "개인 정보 보호 요청이나 질문이 있는 경우 다음 목록에 나열된 지원 및 개인 정보 보호 채널을 통해 Builder.io에 문의하세요.",
      },
      dataCategories: {
        account: {
          title: "계정 및 작업공간 정보",
          body: "로그인하고 호스팅된 워크스페이스를 분리하는 데 사용되는 이름, 이메일 주소, 조직 멤버십, 인증 식별자 및 앱 설정.",
        },
        hostedContent: {
          title: "호스팅된 애플리케이션 콘텐츠",
          body: "Content 녹음, 대화 내용, 문서, 댓글, 작업, 프롬프트, 상담원 응답, 파일 및 구성과 같은 호스팅된 Agent-Native 템플릿에서 생성하거나 업로드합니다.",
        },
        integrations: {
          title: "연결된 통합 데이터",
          body: "캘린더, Slack, 이메일, 저장소, 개발자 도구 등 연결하기로 선택한 서비스의 데이터는 호스팅된 앱에 표시된 범위와 워크플로로 제한됩니다.",
        },
        usage: {
          title: "사용법 및 기술 데이터",
          body: "호스팅 서비스를 운영, 보호 및 개선하는 데 사용되는 장치, 브라우저, IP 주소, 진단 로그, 페이지 및 기능 사용, 오류 및 보안 이벤트입니다.",
        },
      },
      uses: {
        provide:
          "호스팅된 Agent-Native 애플리케이션과 해당 에이전트 워크플로를 제공, 동기화 및 운영합니다.",
        transform:
          "호스팅된 앱에 요청하면 콘텐츠를 기록, 복사, 요약, 검색, 공유 또는 변환할 수 있습니다.",
        auth: "사용자를 인증하고, 조직을 관리하고, 액세스 제어를 시행하고, 남용을 방지합니다.",
        support:
          "사고를 디버깅하고, 지원을 제공하고, 안정성을 측정하고, 호스팅된 제품 경험을 개선하세요.",
        comply: "법적, 보안 및 플랫폼 의무를 준수합니다.",
      },
      links: {
        builderPrivacy: "개인 정보 보호 정책",
        builderPrivacyFull: "Builder.io 개인정보 보호정책",
      },
    },
    about: {
      eyebrow: "Agent-Native 소개",
      title: "에이전트와 사람을 위한 오픈 소스 앱",
      intro:
        "Agent-Native는 AI 에이전트와 사용자 인터페이스가 같은 액션, 데이터, 애플리케이션 상태를 공유하는 앱을 만들기 위한 오픈 소스 프레임워크입니다.",
      sections: {
        project: {
          title: "공유 운영 모델",
          body: "Agent-Native는 에이전트와 인터페이스를 동등한 파트너로 다룹니다. 하나의 액션이 UI 컨트롤, 에이전트 도구, HTTP 엔드포인트, MCP 또는 A2A 기능, CLI 명령과 감사 가능한 워크플로를 지원합니다. 공유 SQL 상태가 사람의 화면과 에이전트의 화면을 일치시킵니다.",
        },
        openSource: {
          title: "기본값은 오픈 소스",
          body: "소스 코드는 MIT 라이선스로 BuilderIO/agent-native 저장소에서 제공됩니다. 개발자는 구현을 검토하고 로컬에서 실행하며 데이터베이스와 모델 공급자를 선택하고 제품에 맞게 조정할 수 있습니다. 호스팅 서비스는 fork 및 자체 배포와 별도로 운영됩니다.",
        },
        hosted: {
          title: "호스팅과 자체 호스팅",
          body: "Builder.io는 agent-native.com에서 Agent-Native 호스팅 앱과 문서를 운영합니다. 직접 앱을 배포하고 운영하려는 팀도 이 프레임워크를 사용할 수 있습니다. 액션 계약, 접근 경계, 에이전트 지침과 공개 프로토콜은 코드와 문서에서 확인할 수 있습니다.",
        },
        community: {
          title: "공개적으로 만드는 프로젝트",
          body: "프로젝트는 GitHub issue, pull request, 문서와 Agent-Native 커뮤니티를 통해 공개적으로 개발됩니다. 문서에서 아키텍처를 배우고, 코드에서 구현을 검증하고, 사용 사례를 논의하거나 변경 사항에 기여할 수 있습니다.",
        },
      },
    },
    contact: {
      eyebrow: "문의",
      title: "Agent-Native에 대해 Builder.io에 문의",
      intro:
        "Agent-Native에 대한 질문, 문제 신고, 개선 제안 또는 보안 우려는 아래 지원, 소스, 커뮤니티 채널을 이용해 주세요.",
      emailLabel: "support@builder.io로 이메일 보내기",
      sections: {
        support: {
          title: "제품 및 호스팅 서비스 지원",
          body: "호스팅 앱, 계정 접근, 문서 문제 또는 해결할 수 없는 동작에 대한 질문은 support@builder.io로 보내 주세요. 공개 URL, 재현 가능한 최소 설명과 관련 요청 또는 실행 ID를 포함하세요. 비밀번호, API 키, Bearer 토큰 또는 비공개 고객 데이터를 보내지 마세요.",
        },
        source: {
          title: "오픈 소스 프로젝트와 커뮤니티",
          body: "소스 코드 버그, 기능 제안, pull request와 구현 논의에는 GitHub 저장소를 사용하세요. 다른 개발자와 대화가 도움이 되는 질문에는 Discord를 이용할 수 있습니다. 먼저 issue와 문서를 검색해 유지관리자가 필요한 맥락을 확인할 수 있게 하세요.",
        },
        security: {
          title: "보안 신고",
          body: "패치되지 않은 취약점을 공개 issue나 채팅에 올리지 마세요. 이용 가능한 보안 채널로 Builder.io에 연락하고 재현과 평가에 필요한 정보만 제공하세요. 일반 지원 요청에 자격 증명, 비공개 데이터 또는 악용 자료를 포함하지 마세요.",
        },
        legal: {
          title: "법률 및 개인정보 보호",
          body: "개인정보 보호 질문은 지원팀에 연락하기 전에 Agent-Native 개인정보 처리방침과 Builder.io 법률 자료를 확인하세요. Builder.io, Inc. 주소는 95 3rd Street, 2nd Floor, San Francisco, CA 94103, United States입니다. 호스팅 서비스 약관과 자체 호스팅 책임은 서비스 약관에 설명되어 있습니다.",
        },
      },
    },
    terms: {
      eyebrow: "서비스 약관",
      title: "Agent-Native 호스팅된 애플리케이션",
      intro:
        "이 약관은 Builder.io이(가) 귀하를 위해 Agent-Native 호스팅 애플리케이션, 호스팅 템플릿, 데모 및 공식 호스팅 서비스를 운영할 때 적용됩니다.",
      scopeCards: {
        hosted: {
          title: "호스팅된 앱",
          body: "Builder.io에서 운영하는 Agent-Native 앱이나 템플릿을 사용할 때 보장됩니다.",
        },
        openSource: {
          title: "오픈 소스",
          body: "MIT 라이선스가 부여된 소스 코드는 오픈 소스 라이선스에 따라 계속 사용할 수 있습니다.",
        },
        selfHosted: {
          title: "자체 호스팅",
          body: "귀하 또는 다른 사람이 운영하는 별도의 배포는 Builder.io 호스팅 서비스가 아닙니다.",
        },
      },
      sections: {
        scope: "범위 및 관련 용어",
        hostedService: "호스팅 서비스",
        accounts: "계정 및 작업 영역",
        content: "귀하의 콘텐츠 및 권한",
        agents: "에이전트, AI 출력 및 통합",
        acceptableUse: "허용되는 사용",
        openSource: "오픈 소스 및 자체 호스팅",
        suspension: "정지 및 종료",
        disclaimers: "면책 조항 및 책임",
        changes: "변경사항 및 연락처",
      },
      paragraphs: {
        scope1:
          "Agent-Native은 오픈 소스이며 해당 소스 코드는 MIT 라이선스에 따라 제공됩니다. 본 약관은 Agent-Native 사용자를 위해 Builder.io에서 운영하는 호스팅된 애플리케이션 및 서비스에만 적용됩니다. Builder.io 외부에서 작동하는 포크, 사용자 정의 템플릿, 개인 배포 또는 자체 호스팅 버전에는 적용되지 않습니다.",
        scope2Prefix: "이 용어는 Builder.io의 더 넓은 범위를 보완합니다.",
        scope2Middle: "그리고 Agent-Native",
        scope2Suffix:
          "회사 또는 조직을 대신하여 호스팅된 Agent-Native 앱을 사용하는 경우 귀하는 해당 조직에 대해 이러한 약관을 수락할 권한이 있음을 나타냅니다.",
        scope3:
          "Agent-Native에는 유료 플랜이나 유료 호스팅 구독이 없습니다. 주문서, 요금, 엔터프라이즈 지원, 서비스 수준 및 데이터 처리 부속서와 같은 Builder.io의 상업적 조건은 별도로 서면 합의하지 않는 한 이 제공 범위에 포함되지 않습니다.",
        hostedService:
          "Builder.io은 호스팅된 Agent-Native 애플리케이션, 템플릿, 데모, 공유 작업 공간, 브라우저 확장 프로그램 및 관련 에이전트 워크플로를 제공할 수 있습니다. 호스팅 서비스는 제품이 발전함에 따라 업데이트, 제한, 일시 중단 또는 중단될 수 있습니다.",
        accounts1:
          "귀하는 계정 정보의 정확성, 계정 활동 및 자격 증명 보안 유지에 대한 책임이 있습니다. 호스팅된 Agent-Native 앱에는 조직 기능, 초대, 공유 리소스, 연결된 통합 및 앱별 액세스 제어가 포함될 수 있습니다. 사용자를 초대하고 사용 권한이 있는 서비스만 연결하세요.",
        accounts2:
          "계정, 작업공간, 통합 또는 공유 리소스가 손상되거나 오용되었다고 생각되면 즉시 Builder.io 지원팀에 문의하세요.",
        content1:
          "귀하는 호스팅된 Agent-Native 앱을 생성, 업로드, 기록, 가져오기 또는 연결하는 콘텐츠의 소유권을 보유합니다. 호스팅된 앱과 해당 에이전트 워크플로가 작동할 수 있도록 해당 콘텐츠를 호스팅, 처리, 전송, 표시, 변환, 분석 및 저장하는 데 필요한 제한된 권한을 Builder.io에 부여합니다.",
        content2:
          "귀하는 귀하가 서비스에 제공하는 콘텐츠, 녹음, 프롬프트, 파일, 자격 증명 및 연결된 통합 데이터에 필요한 권리와 권한을 보유할 책임이 있습니다.",
        agents1:
          "호스팅된 Agent-Native 앱은 귀하의 요청에 따라 AI 에이전트, 도구, 자동화 및 공급자 통합을 실행할 수 있습니다. AI에서 생성된 출력은 불완전하거나, 부정확하거나, 특정 용도에 적합하지 않을 수 있습니다. 중요한 출력, 작업, 내보내기 및 메시지를 사용하기 전에 검토하세요.",
        agents2:
          "귀하가 제3자 서비스를 연결하는 경우 해당 서비스 사용에는 해당 서비스의 자체 약관, 제한, 허가 및 개인 정보 보호 관행이 적용됩니다.",
        openSource:
          "본 약관은 Agent-Native 코드에 대한 오픈 소스 라이선스를 변경하지 않습니다. Agent-Native을 다운로드, 포크, 수정 또는 자체 호스팅하는 경우 MIT 라이선스와 자체 배포에 대해 설정한 조건이 해당 사용에 적용됩니다. 귀하는 귀하가 운영하는 배포에 대한 보안, 개인 정보 보호, 규정 준수, 운영 및 사용자 지원에 대한 책임이 있습니다.",
        suspensionPrefix:
          "Builder.io은(는) 사용자 보호, 법률 준수, 남용 방지, 보안 위험 해결 또는 서비스 운영을 위해 필요한 경우 호스팅된 Agent-Native 서비스에 대한 액세스를 일시 중지하거나 제한할 수 있습니다. You may stop using the hosted service at any time. Some data may remain in backups, logs, or audit records for a limited period as described in the",
        disclaimers1:
          "호스팅된 Agent-Native 서비스는 해당 법률 및 Builder.io과 체결한 별도의 서면 계약에 따라 있는 그대로, 이용 가능한 대로 제공됩니다. Builder.io는 호스팅된 앱, 통합, 자동화 또는 AI 출력이 중단되지 않거나 오류가 없거나 모든 요구 사항을 충족한다고 보장하지 않습니다.",
        disclaimers2Prefix:
          "법이 허용하는 최대 한도 내에서 호스팅된 Agent-Native 서비스에 대한 Builder.io의 책임은 Builder.io의 더 넓은 범위에 설명된 대로 제한됩니다.",
        disclaimers2Suffix: "또는 귀하의 사용에 적용되는 다른 서면 계약.",
        changes1:
          "Agent-Native 호스팅 애플리케이션이 변경되면 본 약관을 업데이트할 수 있습니다. 페이지 상단의 업데이트 날짜는 약관이 마지막으로 수정된 날짜를 보여줍니다.",
        changes2Prefix:
          "이 약관에 대한 질문이 있는 경우 Builder.io에 나열된 지원 채널을 통해 Builder.io에 문의하세요.",
      },
      hostedServicePoints: {
        create:
          "호스팅된 Agent-Native 작업 공간과 템플릿 앱을 만들고 운영하세요.",
        workflows:
          "사용하기로 선택한 상담원 워크플로, 작업, 자동화 및 통합을 실행하세요.",
        store:
          "서비스 제공에 필요한 호스팅된 앱 콘텐츠, 설정, 조직 데이터 및 연결된 계정 상태를 저장합니다.",
        improve:
          "호스팅된 Agent-Native 서비스를 측정, 보호, 디버깅 및 개선합니다.",
      },
      acceptableUse: {
        laws: "호스팅된 Agent-Native 앱을 사용하여 법률을 위반하거나, 권리를 침해하거나, 사람이나 시스템에 해를 끼치지 마세요.",
        bypass:
          "액세스 제어, 속도 제한, 보안 경계 또는 테넌트 격리를 우회하려고 시도하지 마십시오.",
        malware:
          "멀웨어, 자격 증명 도용 자료 또는 서비스를 방해하도록 설계된 콘텐츠를 업로드하지 마십시오.",
        spam: "스팸을 보내거나 무단으로 스크랩하거나 연결된 공급자를 남용하는 데 서비스를 사용하지 마십시오.",
        sensitive:
          "승인을 받지 않고 앱이 해당 용도에 적합한 경우를 제외하고 호스팅된 앱에 비밀이나 민감한 규제 데이터를 넣지 마십시오.",
      },
      links: {
        builderTerms: "서비스 약관",
        privacyPolicy: "개인 정보 보호 정책",
      },
    },
  },
  nav: {
    mods: "모드",
    cli: "CLI",
    legacyApps: "이전 앱",
    headlessApps: "화면 없는 앱",
    modStart: "빠른 시작",
    modManage: "앱과 Mod 관리",
    modPublish: "모드 만들기 및 게시",
    modReference: "CLI 참조",
    overview: "개요",
    coreArchitecture: "핵심 아키텍처",
    dataAuthGovernance: "데이터, 인증, 거버넌스",
    usingYourAgent: "Agent 사용",
    agentResources: "에이전트 리소스",
    integrations: "통합",
    advancedRuntime: "고급: 런타임 확장",
    templatesSection: "앱",
    gettingStarted: "시작하기",
    createWithAgent: "에이전트로 만들기",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "Agent-Native란?",
    agentSurfaces: "Agent 표면",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "핵심 개념",
    agentNativeToolkit: "Toolkit",
    toolkitOverview: "개요",
    toolkitFoundations: "기반",
    toolkitUiPrimitives: "UI 프리미티브",
    customDesignSystem: "사용자 지정 디자인 시스템",
    toolkitEditorsCanvases: "에디터와 캔버스",
    toolkitContextKnowledge: "컨텍스트와 지식",
    toolkitSharing: "공유",
    toolkitCollaboration: "협업",
    toolkitSettings: "설정",
    toolkitOrgTeam: "조직 및 팀",
    toolkitSetupConnections: "설정 및 연결",
    toolkitCommandNavigation: "명령 및 탐색",
    toolkitResources: "리소스",
    toolkitAgentUx: "에이전트 경험",
    toolkitDashboard: "대시보드",
    toolkitChatHistory: "채팅 기록",
    toolkitAgentPage: "에이전트 페이지",
    toolkitNotifications: "알림",
    toolkitHistory: "기록",
    toolkitCommentsReview: "댓글 및 리뷰",
    toolkitObservability: "관측성",
    featureKits: "기능 키트",
    appChrome: "앱 프레임",
    capabilityPackages: "Capability 패키지",
    capabilityPackagesOverview: "개요",
    packageLifecycle: "패키지 수명 주기",
    versioningAndStability: "버전 관리 및 안정성",
    templatesOverview: "템플릿",
    pureAgentApps: "자동화 우선 앱",
    faq: "FAQ",
    server: "서버",
    serverOverview: "개요",
    serverMiddleware: "미들웨어",
    serverPlugins: "플러그인",
    serverRoutes: "라우트",
    client: "클라이언트",
    clientOverview: "개요",
    clientDataSync: "데이터 및 동기화",
    clientAgentChat: "Agent 채팅",
    clientAdvanced: "고급",
    clientSyncInternals: "동기화 내부",
    clientEntryPoints: "엔트리 포인트",
    routing: "라우팅",
    actions: "작업",
    actionsPackageSection: "Actions 패키지",
    actionsPackageOverview: "개요",
    actionsPackageQuickstart: "빠른 시작",
    actionsPackageWhy: "왜 Actions인가요?",
    actionsPackageIntegrations: "통합",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue 및 Nuxt",
    actionsPackageSvelte: "Svelte 및 SvelteKit",
    actionsPackageServers: "기타 프레임워크 및 서버",
    actionsPackageSurfaces: "CLI, MCP 및 AI SDK",
    actionsPackageAuthMigration: "인증 및 마이그레이션",
    actionsPackageBeyond: "Actions 그 이상",
    actionsOverview: "개요",
    actionsDefining: "Actions 정의하기",
    actionsAccessControl: "액세스 및 권한 부여",
    actionsRunContext: "실행 컨텍스트",
    actionsOtherSurfaces: "다른 표면들",
    actionsAdvanced: "고급 및 레거시",
    actionsAgentTools: "프로덕션 에이전트 액세스",
    publicAgentWeb: "공개 Agent Web",
    database: "데이터베이스",
    databaseProviders: "데이터베이스 프로바이더",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "국제화",
    localFileMode: "로컬 파일 모드",
    fileUploads: "파일 업로드",
    stagedUploads: "단계별 업로드",
    deployment: "배포",
    deploymentOverview: "개요",
    deploymentProviders: "호스팅 제공업체",
    deploymentProduction: "프로덕션 및 고급",
    deployAnApp: "앱 배포",
    workspaceDeployment: "워크스페이스 배포",
    deploymentNodeDocker: "Node.js",
    deploymentDocker: "Docker",
    deploymentVercel: "Vercel",
    deploymentNetlify: "Netlify",
    deploymentCloudflare: "Cloudflare",
    deploymentRender: "Render",
    deploymentKoyeb: "Koyeb",
    deploymentDenoDeploy: "Deno Deploy",
    deploymentAzureStaticWebApps: "Azure Static Web Apps",
    deploymentAwsLambda: "AWS Lambda",
    deploymentAwsAmplify: "AWS Amplify",
    deploymentOtherPlatforms: "기타 플랫폼",
    ssrCaching: "SSR 캐싱",
    deploymentEnvironmentVariables: "배포: 환경 변수",
    updatingUiInProduction: "프로덕션에서 UI 업데이트",
    environmentVariables: "환경 변수",
    telemetry: "텔레메트리",
    progress: "진행 상황",
    authentication: "인증",
    multiTenancy: "멀티테넌시",
    organizationsTeamsPermissions: "조직, 팀 및 권한",
    administeredDeployments: "관리형 배포",
    securityDataScoping: "보안 및 데이터 범위",
    sharingPrivacy: "공유 및 개인정보",
    trackingAnalytics: "추적 및 분석",
    auditLog: "감사 로그",
    doctorCodeChecks: "Doctor (코드 검사)",
    observability: "관측성",
    recorder: "레코더",
    observationalMemory: "관측 메모리",
    ciEvalGate: "CI 평가 게이트",
    usingYourAgentOverview: "개요",
    contextAwareness: "컨텍스트 인식",
    agentMentions: "Agent 멘션",
    voiceInput: "음성 입력",
    dropInAgent: "Drop-in Agent 추가",
    componentApi: "컴포넌트 API",
    nativeChatUi: "네이티브 채팅 UI",
    agentkit: "AgentKit",
    generativeUi: "생성형 UI",
    realTimeCollaboration: "실시간 협업",
    agentResourcesOverview: "에이전트 리소스 개요",
    skills: "스킬",
    customAgentsTeams: "사용자 지정 Agents 및 팀",
    workspaceGovernance: "Workspace 거버넌스",
    recurringJobs: "반복 작업",
    automations: "자동화",
    compareFrameworks: "프레임워크 비교",
    dataPrograms: "데이터 프로그램",
    multiAppWorkspaces: "멀티 앱 Workspaces",
    onboardingApiKeys: "온보딩 및 API 키",
    messaging: "메시징 (Slack, Email...)",
    messagingRecipes: "메시징 레시피",
    messagingInternals: "메시징 내부 구조",
    dispatch: "Dispatch",
    portal: "Portal",
    a2aProtocol: "A2A 프로토콜",
    mcpClients: "MCP 클라이언트 (도구 추가)",
    httpApi: "HTTP API (작업 호출)",
    mcpServer: "MCP 서버 (앱 노출)",
    externalAgents: "외부 Agents (호스트 연결)",
    externalAgentsCatalog: "외부 Agents 카탈로그",
    mcpApps: "MCP Apps (인라인 UI)",
    webMcp: "WebMCP (브라우저 도구)",
    crossAppSso: "크로스 앱 SSO",
    notifications: "알림",
    automationConnectors: "워크플로 커넥터",
    workspaceConnections: "Workspace 연결",
    creatingTemplates: "템플릿 만들기",
    syncingTemplateChanges: "템플릿 변경 사항 동기화",
    writingAgentInstructions: "Agent 지침 작성",
    embeddingSdk: "임베딩 SDK",
    agentNativeCodeUi: "Agent-Native 코드 UI",
    harnessAgents: "Harness 에이전트",
    adapters: "어댑터",
    cliAdapters: "CLI 어댑터",
    processors: "인루프 프로세서",
    durableBackgroundRuns: "지속 백그라운드 실행",
    durableResume: "내구성 있는 재개",
    blueprintInstaller: "Blueprint 설치 도구",
    chat: "채팅",
    chatOverview: "개요",
    chatFeatures: "기능",
    chatAgent: "Agent와 대화",
    chatIntegrations: "앱 간 사용",
    chatDevelopers: "개발자 가이드",
    calendar: "캘린더",
    calendarOverview: "개요",
    calendarAgent: "Agent와 대화",
    calendarFeatures: "기능",
    calendarIntegrations: "앱 간 사용",
    calendarDevelopers: "개발자 가이드",
    content: "콘텐츠",
    contentOverview: "개요",
    contentEditing: "작성 및 정리",
    contentDatabases: "컬렉션 및 양식",
    contentSync: "로컬 파일 및 동기화",
    contentDevelopers: "개발자 가이드",
    plans: "Plans",
    visualPlans: "시각적 계획",
    planReviewWorkflow: "리뷰 및 댓글",
    planAutomations: "이벤트 및 자동화",
    planLocalAndDesktop: "로컬 파일 및 데스크톱",
    planDevelopers: "개발자 가이드",
    appSkills: "앱 Skills",
    turnIntoApp: "앱으로 전환",
    prVisualRecap: "PR 시각적 요약",
    planPluginMarketplace: "Plan 플러그인 및 마켓플레이스",
    slides: "슬라이드",
    slidesOverview: "개요",
    slidesFeatures: "기능",
    slidesAgent: "Agent와 대화",
    slidesIntegrations: "앱 간 사용",
    slidesDevelopers: "개발자 가이드",
    analytics: "분석",
    analyticsOverview: "개요",
    analyticsDashboards: "대시보드 및 분석",
    analyticsConnectors: "데이터 소스 연결",
    analyticsMonitoringAndSessions: "모니터링 및 세션 리플레이",
    analyticsDevelopers: "개발자 가이드",
    mail: "메일",
    mailOverview: "개요",
    mailAgent: "Agent와 대화",
    mailInbox: "받은편지함 및 자동화",
    mailDraftsAndQueue: "임시보관함 및 예약 전송",
    mailDevelopers: "개발자 가이드",
    clips: "클립",
    clipsOverview: "개요",
    clipsFeatures: "기능",
    clipsAgent: "Agent와 대화",
    clipsIntegrations: "앱 간 사용",
    clipsDevelopers: "개발자 가이드",
    clipsEmbed: "Clips 임베드",
    assets: "자산",
    assetsOverview: "개요",
    assetsGeneration: "생성 및 정제",
    assetsPresets: "프리셋",
    assetsIntegrations: "앱 간 사용",
    assetsDevelopers: "개발자 가이드",
    design: "Design",
    designOverview: "개요",
    designFeatures: "기능",
    designAgent: "Agent와 대화",
    designIntegrations: "앱 간 사용",
    designDevelopers: "개발자 가이드",
    dispatchOverview: "개요",
    dispatchFeatures: "기능",
    dispatchAgent: "Agent와 대화",
    dispatchIntegrations: "앱 간 사용",
    dispatchDevelopers: "개발자 가이드",
    dispatchReference: "액션 및 데이터 참조",
    forms: "양식",
    formsOverview: "개요",
    formsFeatures: "기능",
    formsAgent: "Agent와 대화",
    formsIntegrations: "앱 간 사용",
    docsComponents: "Docs Components",
    formsDevelopers: "개발자 가이드",
    onThisPage: "이 페이지",
    apps: "앱",
    sections: "섹션",
    sourcesAndGrading: "출처 및 등급 산정",
    license: "라이선스",
    credits: "크레딧",
    relatedGuides: "관련 가이드",
    appReview: "{{app}} 리뷰",
    relatedLinks: "관련 링크",
  },
  desktopHome: {
    title: "한 사람 한 사람에게 {{word}} 앱.",
    word: "맞춰지는",
    intro:
      "무료 오픈 소스 앱을 설치하고, 나만의 AI 에이전트나 커뮤니티 모드로 바꿔 보세요.",
    explore: "앱 둘러보기",
    heroVideo: "앱 및 모드와 에이전트 채팅을 나란히 연 Agent-Native Desktop",
    frictionTitle: "내 스타일로 바꾸고 최신 상태로 유지하세요.",
    frictionBody:
      "AI 에이전트가 코드를 수정할 수는 있어도, 설정과 빌드와 업데이트는 여전히 내 몫입니다.",
    onYourOwn: "혼자 할 때",
    withAgentNative: "Agent-Native와 함께",
    routeStart: "오픈 소스 앱",
    routeEnd: "나만의 앱",
    clone: "클론",
    setUp: "설정",
    edit: "수정",
    build: "빌드",
    debug: "디버그",
    rebuild: "다시 빌드",
    update: "업데이트",
    pick: "고르기",
    prompt: "요청하기",
    use: "사용하기",
    appsTitle: "자유롭게 맞춤 설정할 수 있는 무료 앱을 설치하세요.",
    appsBody:
      "디자인을 스케치하고, 사진을 편집하고, 코드를 작성하거나 웹을 탐색하세요.",
    benchmarksBody:
      "어떤 앱을 고를지 고민되나요? 여기서 오픈 소스 앱의 벤치마크를 비교해 보세요.",
    benchmarksLink: "벤치마크 보기",
    subscriptionTitle: "기존 구독을 그대로 사용하세요",
    subscriptionBody:
      "ChatGPT 구독으로 Codex를, Claude 구독으로 Claude Code를 사용할 수 있습니다. Agent-Native는 Antigravity, Muse Code, Grok Build, OpenCode 등도 지원합니다.",
    changeTitle: "에이전트에게 변경을 요청하세요",
    changeBody:
      "원하는 내용을 일상적인 말로 설명하세요. 에이전트가 앱에서 바로 변경합니다.",
    changeVideo: "채팅 요청에 따라 에이전트가 {{app}}을 바꾸는 모습",
    modsTitle: "커뮤니티 모드를 설치하세요",
    modsBody:
      "모드는 누군가 만들어 공유한 변경 사항입니다. 클릭 한 번으로 받거나 직접 만든 모드를 공유하세요.",
    browseMods: "모든 모드 보기",
    modVideo: "{{app}}에 커뮤니티 모드를 설치하는 모습",
    agentTitle: "모든 앱에서 하나의 에이전트",
    agentBody:
      "에이전트가 한 앱에서 읽고 다른 앱에서 작업합니다. 복사해서 붙여 넣을 필요가 없습니다.",
    agentVideo: "하나의 에이전트가 한 앱에서 읽고 다른 앱에서 작업하는 모습",
    pauseFilm: "애니메이션 일시정지",
    playFilm: "애니메이션 재생",
    endTitle: "모든 앱을 내 것으로",
    endBody: "앱을 쓰는 방식은 사람마다 다르니까요.",
    source: "Agent-Native Desktop은 {{link}}입니다.",
    sourceLink: "무료 오픈 소스",
  },
  speed: {
    timedApart:
      "{{app}}와(과) {{original}}은(는) 서로 다른 테스트에서 측정했으므로 속도 등급을 직접 비교할 수 없습니다.",
    stepsOnly:
      "이 시간에는 표시된 단계만 포함됩니다. 작은 차이는 백그라운드 활동 때문일 수 있습니다.",
    linkedTests:
      "{{shared}}은(는) 두 테스트에 모두 참여했고, 이를 기준으로 {{extra}}을(를) {{other}} 테스트와 같은 척도에 놓았습니다. 그 작업에서도 {{extra}}와(과) {{shared}}의 차이가 같다고 가정한 것입니다.",
    separateTests:
      "{{shared}} 앱은 두 가지 비교에 포함됩니다. 이 앱의 등급은 {{other}} 테스트에서 나온 것입니다. {{extra}}의 등급은 {{shared}} 대비 별도 테스트에서 나온 것입니다.",
    timedVersion:
      "{{app}} 시간은 {{timed}}에 대한 것입니다. 이 페이지의 대부분이 다루는 버전인 {{checked}}는 측정하지 않았습니다.",
    timedMacDocs:
      "Mac에서 {{app}} {{timed}} 버전의 속도를 측정했습니다. 이 페이지의 다른 확인 항목은 대부분 {{checked}} 버전 문서를 바탕으로 합니다.",
    lightroomClassicTimed:
      "같은 Adobe 요금제에 포함된 데스크톱 앱인 Lightroom Classic의 속도를 측정했습니다. 새로운 Lightroom 앱은 로그인한 계정의 라이브러리를 열기 때문에 측정하지 않았습니다. Lightroom Classic의 속도 등급은 Lightroom의 종합 점수에 반영됩니다.",
    lightroomClassicGrade:
      "darktable은 C, Lightroom Classic, RawTherapee, LightCraft는 D를 받았습니다. 사진을 밝게 하는 작업은 darktable이, 내보내기는 Lightroom Classic이 가장 빨랐습니다. 새 폴더를 표시하는 데는 Lightroom Classic이, 사진을 밝게 하는 데는 RawTherapee가 가장 오래 걸렸고, 내보내는 데는 LightCraft가 압도적으로 오래 걸렸습니다.",
    designAppsTimed:
      "직접 만든 간단한 그림으로 FigCraft, OpenPencil, 자사 앱 Agent-Native Design의 시간을 측정했습니다. 사용자 파일에서는 결과가 다를 수 있습니다. FigCraft와 Design은 테스트용 Mac에서 실행했으므로 앱 로딩 시간은 포함되지 않습니다.",
    taskAppsTimed:
      "같은 Mac의 Chrome에서 작업 3,000개로 Super Productivity와 Vikunja의 처리 시간을 측정했습니다. Todoist는 프로젝트당 미완료 작업을 300개로 제한합니다.",
    whiteboardAppsTimed:
      "직접 만든 로컬 테스트 페이지에서 tldraw와 Excalidraw만 테스트했습니다. 좌석 배치도마다 3,240석을 배치했습니다. AFFiNE은 이번 테스트에서 제외했습니다.",
    drawioTimed:
      "draw.io는 B를 받았고 A에 조금 못 미쳤습니다. 점수는 89.9점이며 A는 90점부터입니다. 한 회씩 제외한 점수는 89.79점에서 90.15점 사이였습니다. 즉, B와 A의 경계선에 딱 걸쳐 있습니다. 각각 3,240석인 좌석 배치도 8개로 draw.io를 Excalidraw와 비교해 평가했습니다. 두 편집기 모두 로컬에서 오프라인으로 실행했습니다. Lucidchart는 이번 테스트에 포함되지 않았습니다. Excalidraw의 A 등급은 tldraw와 비교한 별도 테스트에서 나온 결과입니다.",
    noteAudioCheck:
      "Audacity의 A 등급은 확실하지 않습니다. 이 등급은 같은 모델의 서로 다른 Mac에서 나온 것입니다. 12월 31일에 세 앱을 Mac 한 대에서 확인했을 때 Audacity는 B였습니다(여기의 92.8 대비 89.0). 그 확인의 다섯 라운드 내내 관련 없는 문자 인식 작업이 평균 프로세서 코어 약 1개를 쓰며 실행되었고, 그 영향은 알 수 없습니다. 게시된 등급은 그대로입니다.",
    noteHalfSizeRecordings:
      "Final Cut Pro, Kdenlive, FilmCraft, Shotcut은 절반 크기 녹화에서 열기와 이동이 끝날 때의 작은 변화를 놓쳤을 수 있으므로 속도 등급이 바뀔 수 있습니다.",
    mailAppsTimed:
      "MailCraft와 Thunderbird에 대한 속도 등급은 Linux에서 가상의 메시지 100,000개로 두 앱만 비교한 것입니다. MailCraft의 데스크톱 앱을 Linux에서 측정했습니다. Outlook은 해당 테스트에 포함되지 않았습니다.",
  },
  grades: {
    noScores: "이 앱들은 이 비교에서 점수가 없습니다.",
    seeResults: "편집 결과 보기",
    notGradedWeighted:
      "미평가: {{columns}}. 이 점수는 나머지 등급의 가중 평균입니다.",
    app: "앱",
    tableLabel: "앱별 등급",
    about: "이 등급에 대해",
    notGraded: "등급 없음",
    howWeGrade: "등급 산정 방식",
    price: "가격",
    customization: "맞춤화",
    levelFullSource: "전체 소스",
    levelExtensions: "확장 프로그램",
    levelSettings: "설정",
    oneNoteImportUnavailable:
      "Agent-Native의 NoteCraft에서 OneNote 파일을 가져올 수 없었습니다.",
    noImport: "열기만 테스트 · 가져오기는 하지 않음",
    overallBreakdown: "{{app}} 종합 등급 산출 방식",
    scoreBreakdown: "{{app}} 현재 점수 산출 방식",
    gradeWeight: "등급의 {{n}}%",
    scoreWeight: "점수의 {{n}}%",
    importChecks: "가져오기 검사 {{total}}개 중 {{passed}}개 통과",
    amplitudeImport:
      "PostHog는 이벤트 10개와 사용자 5명을 모두 가져오고 속성 검사 248개를 통과했지만, 이벤트 10개 모두 방문자 대신 가져오기 도구의 운영체제 버전을 표시했습니다.",
    openingCount: "파일 {{total}}개 중 {{passed}}개 · 열기만 테스트",
    otherFilesCount: "다른 파일 {{total}}개 중 {{passed}}개 · 열기만 테스트",
    fileCount: "파일 {{total}}개 중 {{passed}}개",
    dueDateCount: "작업 {{total}}개 중 {{passed}}개의 마감일이 정확하게 유지됨",
    folderCopyCount:
      "폴더 복사본 {{total}}개 중 {{passed}}개가 Finder의 복사본과 일치",
    folderZipCount:
      "폴더 복사와 ZIP 작업 {{total}}건 중 {{passed}}건이 Finder와 일치",
    saveProjectCount:
      "{{total}}개 중 {{passed}}개 프로젝트, 저장 충실도만 확인",
    openFormatCount:
      "{{total}}개 중 {{passed}}개 · {{format}} 파일 열기만 확인",
    otherFormatCount:
      "{{total}}개 중 {{passed}}개의 다른 {{format}} 파일, 열기만 확인",
    themeColorCount: "{{total}}개 중 {{passed}}개 테마, 저장된 색상만 확인",
    chatJsonCount: "{{total}}개 중 {{passed}}개 채팅, JSON 가져오기만 확인",
    blankLineCount:
      "{{total}}개 중 {{passed}}개 프로젝트, 빈 줄 정확 저장만 확인",
    skillFileCount: "{{total}}개 중 {{passed}}개 스킬 파일, 열기만 확인",
    markdownTextCount:
      "{{total}}개 중 {{passed}}개 Markdown 파일, 텍스트만 확인",
    markdownIndexCount:
      "{{total}}개 중 {{passed}}개 Markdown 파일, 색인만 확인",
    separateFileTest:
      "이 별도 테스트는 종합 등급이나 순위에 반영되지 않습니다.",
    quickTake: "핵심 요약",
    bookmarkCount: "북마크 {{total}}개 중 {{passed}}개",
    importAfterEffectsHyperFrames:
      "HyperFrames는 After Effects 프로젝트(.aep)를 열 수 없습니다.",
    importPremiereProFilmCraft:
      "FilmCraft 웹 에디션은 Premiere Pro 프로젝트(.prproj)를 지원하지 않습니다.",
    importPremiereProKdenlive:
      "Mac용 Kdenlive는 Premiere Pro 프로젝트 파일(.prproj)을 직접 여는 기능을 지원하지 않습니다.",
    importPremiereProShotcut: "이 앱은 Premiere Pro 프로젝트를 열 수 없습니다.",
    importCapcutFilmCraft:
      "FilmCraft 웹 에디션은 CapCut 프로젝트를 열 수 없습니다.",
    importCapcutKdenlive:
      "Kdenlive는 CapCut 프로젝트를 편집 가능한 타임라인으로 열 수 없습니다.",
    importCapcutShotcut: "이 앱은 CapCut 프로젝트를 열 수 없습니다.",
    importFinalCutProKdenlive:
      "이 앱은 Final Cut Pro 프로젝트를 열 수 없습니다.",
    importTldrawExcalidraw: "이 앱은 tldraw 파일을 열 수 없습니다.",
    importPowerpointOpenSlide: "이 앱은 PowerPoint 파일을 열 수 없습니다.",
    importOmnigraffleExcalidraw: "이 앱은 OmniGraffle 파일을 열 수 없습니다.",
    importOmnigraffleGraphvizOnline:
      "이 앱은 편집기가 DOT 텍스트를 요구하므로 OmniGraffle 파일을 열 수 없습니다. 시도한 .graffle 파일 두 개 모두 구문 오류가 발생했습니다.",
    importAbletonLiveopenDAW: "이 앱은 Ableton Live Sets를 열 수 없습니다.",
    importSubstance3dDesignerMaterialMaker:
      "이 앱은 Substance 3D Designer 프로젝트를 열 수 없습니다.",
    importAppleNotesMemos:
      "Memos는 Apple Notes Markdown 파일을 가져올 수 없습니다.",
    importGmailAgentNativeMail:
      "Agent-Native Mail에는 메일 파일(.eml 또는 .mbox)을 여는 방법이 없습니다.",
    importTodoistSuperProductivity:
      "Agent-Native의 Super Productivity는 Todoist CSV 파일을 가져오거나 Todoist 가져오기 도구를 열 수 없습니다. 제작사의 Mac 앱은 작업을 가져오고 날짜를 유지했습니다.",
    importAmplitudeUmami:
      "Umami에는 Amplitude 이벤트를 가져오는 방법이 없습니다.",
    notYetGraded: "아직 등급 없음",
    noLongerAvailable: "더 이상 사용할 수 없음",
    doesNotApply: "해당 없음",
    native: "네이티브 형식",
    nativeNote: "{{app}}의 자체 형식이므로 평가할 대상이 없습니다.",
    weightedOther: "{{app}}: 종합 등급은 다른 등급의 가중 평균입니다.",
    borderline: "경계선상",
    borderlineNote:
      "{{column}}({{app}}): 이 등급은 경계선상에 있습니다. 한 회차를 제외하면 점수는 {{low}}~{{high}}입니다.",
    roundOmitted: "한 회차를 제외함",
    rangeTo: "~",
  },
  reviewMods: {
    further: "{{name}} 추가 맞춤 설정",
    across: "앱 맞춤 설정",
    agent:
      "Agent-Native에서 에이전트에게 변경을 요청하거나 커뮤니티 모드를 적용해 {{name}} 앱을 맞춤 설정할 수 있습니다.",
    prompt:
      "Mods에서 **Make a mod**를 선택하고 에이전트에게 무엇을 바꾸고 어디에 표시할지 알려 주세요.",
    more: "더 많은 모드",
    filter: "앱별로 모드 필터링",
    modsTitle: "모드",
    seeAllMods: "모든 모드 보기",
    whatAreMods: "모드란 무엇인가요?",
    modIntroTarget:
      "{{name}}에서 **추가하거나 변경할 내용**을 설명하면 Agent-Native가 모드를 만들어 줍니다. 아래에서 **커뮤니티 모드를 설치**할 수도 있습니다.",
    modIntroExisting: "Agent-Native에서 커뮤니티 모드로 **기능을 추가하세요**.",
    modIntroPaused: "모드는 Agent-Native에서 실행됩니다.",
    modIntroUnavailable:
      "{{name}}에 **추가하고 싶은 기능**을 Agent-Native에 설명하세요. 아래 모드는 아직 설치할 수 없습니다.",
  },
  guideSections: {
    switchHeading: "{{from}}에서 {{apps}}(으)로 무엇을 가져갈 수 있나요?",
    chartScale:
      "차트마다 눈금이 다르므로 막대 높이가 아니라 숫자를 비교하세요. ‘보통’은 건수가 있었던 주 또는 달의 중간값입니다.",
    downloadMeasurements: "측정값 {{count}}개 다운로드(CSV)",
    publisherImage: "제작사 제공 이미지",
    appWithMod: "{{mod}} 모드를 적용한 {{app}}",
    moreHighlightsOne: "사용자 리포트 하이라이트 {{count}}개 더 보기",
    moreHighlightsOther: "사용자 리포트 하이라이트 {{count}}개 더 보기",
    whatPeopleLike: "사용자들이 만족하는 점",
    whatPeopleDislike: "사용자들이 아쉬워하는 점",
    faqs: "자주 묻는 질문",
    sourcePrefix: "출처: ",
    sourcesPrefix: "출처: ",
    sourceLink: "출처",
    performanceTitle: "성능",
    shorterBarsFaster: "막대가 짧을수록 빠릅니다",
    medianShorterBarsFaster: "중앙값 시간 · 막대가 짧을수록 빠릅니다",
    howWeTimed: "측정 방법",
    showAllTimings: "전체 소요 시간 보기",
    hideTimings: "소요 시간 숨기기",
    speedByTask: "작업별 속도",
    roundOne: "{{count}}회",
    roundOther: "{{count}}회",
    activeDevelopment: "개발 활성도",
    howWeGradeDevelopment: "개발 활동 평가 방식",
    dataAndMethod: "데이터 및 산출 방식",
    moreTasks: "더 많은 작업",
    performanceComparison: "성능 비교",
    methodology: "측정 방법",
    testSetup: "테스트 설정, 코드 및 결과",
    testDetails: "테스트 세부 정보",
    updatedMonth: "마지막 업데이트 {{month}}",
    excelSample:
      "다른 사람이 공개한 통합 문서 20개로 등급을 매겼습니다. 20개 중 2개는 소프트웨어 라이브러리가 자체 테스트용으로 보관하는 샘플 파일입니다.",
    univerExcel:
      "무료 에디션에서는 Excel 파일을 열거나 저장할 수 없습니다. 제작사는 이를 유료 버전의 일부로 판매하고 있으며, 앱 메뉴에서 실행할 방법을 찾지 못했습니다.",
    univerSheets:
      "무료 에디션에서는 Google Sheets에서 내려받은 파일을 포함해 Excel 파일을 열거나 저장할 수 없습니다. 제작사는 이를 유료 버전의 일부로 판매하고 있으며, 앱 메뉴에서 실행할 방법을 찾지 못했습니다.",
    sheetsSample:
      "이 등급은 Excel 통합 문서를 올바른 내용으로 여는 작업을 다룹니다. 차트, 그림, 색상 또는 변경 내용을 Google Sheets로 다시 저장하는 것은 포함하지 않습니다.",
    developmentRule:
      "오픈 소스 앱: 최근 26주(더 새로운 앱은 시작 이후)에 병합된 코드를 봅니다. 등급의 60%는 실제로 반영된 작업의 양으로, 병합된 풀 리퀘스트와 직접 변경을 각각 한 번씩 셉니다. 40%는 변경이 있었던 주의 수입니다. 봇, 생성된 파일, 번역, 아주 작은 수정은 세지 않습니다. 비공개 소스 앱: 제작사가 2025년 12월부터 2026년 11월까지 발표한 실질적인 개선을 셉니다. 등급의 60%는 그 개수로, 12개면 만점입니다. 40%는 개선이 있었던 달의 수로, 6개월이면 만점입니다. 문서화된 수정만 있었던 달은 절반으로 셉니다.",
    developmentLimits:
      "오픈 소스 앱에서는 코드 100줄 이상을 바꾼 변경을 1, 10~99줄을 바꾼 변경을 0.5로 셉니다. 한 주는 최대 20까지 셉니다. 비공개 소스 앱은 1년에 한 번의 업데이트뿐이면 C를 넘을 수 없습니다. 서비스가 끝났거나 아무것도 출시하지 않은 앱은 F입니다. 아직 다 세지 못한 앱은 이전 등급을 유지합니다.",
  },
  gradePreview: {
    takeaway: {
      weekAll: "코드가 매주 바뀝니다.",
      weekNew: "시작한 뒤로 코드가 매주 바뀌었습니다.",
      weekAlmost: "코드가 거의 매주 바뀝니다.",
      weekMost: "코드가 대부분의 주에 바뀝니다.",
      weekHalf: "코드가 전체 주의 절반 정도에 바뀝니다.",
      weekRare: "코드가 가끔씩만 바뀝니다.",
      weekFew: "{{total}}주 중 {{busy}}주에만 코드가 바뀌었습니다.",
      weekNone: "이 {{total}}주 동안 집계된 변경이 없었습니다.",
      monthAll: "매달 개선이 있었고, 보통 한 달에 약 {{usual}}건이었습니다.",
      monthAllLeast:
        "매달 개선이 있었고, 보통 한 달에 {{usual}}건 이상이었습니다.",
      monthEvery: "매달 개선이 있었습니다.",
      monthSome:
        "{{total}}개월 중 {{busy}}개월에 개선이 있었고, 그런 달에는 보통 약 {{usual}}건이었습니다.",
      monthSomeLeast:
        "{{total}}개월 중 적어도 {{busy}}개월에 개선이 있었고, 그런 달에는 보통 {{usual}}건 이상이었습니다.",
      monthFew: "{{total}}개월 중 {{busy}}개월에만 개선이 있었습니다.",
      monthLeast: "{{total}}개월 중 적어도 {{busy}}개월에 개선이 있었습니다.",
      monthGaps:
        "{{total}}개월 중 {{busy}}개월에서 개선 {{found}}건을 찾았습니다. {{unread}}개월은 확인할 수 없었으므로 실제로는 더 많을 수 있습니다.",
      monthFixes: "수정만 나왔고 개선은 없었습니다.",
      monthNone: "이 {{total}}개월 동안 발표된 개선이 없었습니다.",
      monthUnread: "확인할 수 있었던 달에는 개선을 찾지 못했습니다.",
    },
    week: "주별로 센 변경 수",
    month: "월별로 발표된 개선 수",
    weekScale: "가장 높은 막대: 한 주 {{count}}건",
    monthScale: "가장 높은 막대: 한 달 {{count}}건",
    changes: "집계된 변경",
    improvements: "개선",
    notRead: "이 달은 확인할 수 없었습니다",
    notReadKey: "확인할 수 없었던 달",
    unread: "{{date}}: 이 달은 확인할 수 없었습니다",
    activity: {
      fromChangeLog:
        "draw.io는 각 릴리스를 코드 변경 한 건으로 공개하므로 변경 기록의 개선 사항을 셉니다.",
      shipsVsCode:
        "이 앱은 Microsoft의 오픈 소스 편집기 VS Code를 제공하므로 그 프로젝트의 작업을 셉니다.",
      fromNotes:
        "ONLYOFFICE는 코드를 묶어서 공개하므로 릴리스 노트의 개선 사항을 셉니다.",
      pullRequests:
        "같은 기간에 병합된 풀 리퀘스트: {{merged}}건. 열린 요청: {{opened}}건.",
      newApp:
        "이 앱은 나온 지 26주가 안 되어, 시작 이후의 모든 온전한 주를 셉니다.",
      fixMonths: "수정만 있었던 달: {{months}}개월.",
      open: "센 변경: {{changes}}건. 변경이 있었던 주: {{weeks}}주 중 {{busy}}주.",
      closed:
        "2025년 12월부터 2026년 11월까지 발표된 개선: {{count}}건. 개선이 있었던 달: {{months}}개월.",
      closedAtLeast:
        "2025년 12월부터 2026년 11월까지 발표된 개선: 최소 {{count}}건. 개선이 있었던 달: 최소 {{months}}개월.",
      fixOnly: "2025년 12월부터 2026년 11월까지 수정 사항만 나왔습니다.",
      ended: "{{date}}에 서비스를 종료했습니다.",
      nothing: "2025년 12월부터 2026년 11월까지 아무것도 나오지 않았습니다.",
      kept: "최근 작업 집계를 마치지 못해 이전 등급을 유지합니다.",
      uncounted: "아직 {{app}}의 최근 작업을 집계하지 않았습니다.",
    },
    weekOf: "{{date}} 주: 변경 {{count}}건",
    inMonth: "{{date}}: 개선 {{count}}건",
    similarScores:
      "건수가 크게 달라도 점수는 비슷할 수 있습니다. 일정한 양을 넘으면 변경이나 개선이 더 많아도 점수가 오르지 않으며, 꾸준히 작업했는지도 점수에 들어갑니다.",
    weeklyChanges: "주별로 센 변경 수, {{from}}~{{to}}.",
    can: "{{app}}가 할 수 있는 것",
    half: "부분 지원 또는 모드는 절반으로 계산합니다.",
    share:
      "등급을 매기려면 직접 확인한 보고가 3건 필요합니다. 10건 미만은 표본이 작습니다. 의견이 엇갈리는 보고는 절반으로 계산합니다.",
    noFeatures: "등급을 매길 만큼 {{app}}의 기능을 충분히 확인하지 못했습니다.",
    noFiles: "{{app}}에는 파일 등급이 없습니다.",
    untested:
      "다른 앱들을 {{app}}와 비교합니다. 해당 앱이 저장하는 사본은 테스트하지 않았으므로 자체 등급은 없습니다.",
    tested: "{{format}} 파일로 테스트했습니다.",
    noTimes: "{{app}}에는 속도 등급이 없습니다.",
    separateTimes: "{{app}}의 속도 등급은 별도의 테스트에서 가져왔습니다.",
    separateWith:
      "{{app}}는 {{others}}와 함께 별도 테스트에서 시간을 측정했습니다.",
    times: "각 작업에 걸린 시간",
    faster: "낮을수록 빠릅니다.",
    fewReports: "등급을 매기려면 보고가 3건 필요합니다.",
    reports: "사람들이 {{app}}에 대해 말하는 것",
    gone: "{{app}}는 더 이상 사용할 수 없어 종합 점수가 없습니다.",
    goFeatures: "기능 표 보기",
    goCompatibility: "파일 테스트 보기",
    goPerformance: "속도 테스트 보기",
    goDevelopment: "활발한 개발 현황 보기",
    goFeedback: "사용자 의견 보기",
    fileTestPhotoshop:
      "게시된 템플릿 {{total}}개 중 {{passed}}개가 앱에서 올바르게 보였고, 저장 후 Photoshop에서도 올바르게 보였습니다.",
    fileTestVsCode:
      "확인한 확장 {{total}}개 중 {{passed}}개를 사용할 수 있었습니다.",
    importChecksSentence: "가져오기 검사 {{total}}개 중 {{passed}}개 통과.",
    openingOnlySentence: "파일 {{total}}개 중 {{passed}}개 열기만 확인.",
    fileSampleNote:
      "등급을 매기려면 결과가 명확한 파일이 10개 필요합니다. 표본이 작으면 확실성이 떨어집니다.",
    reportPositive: "긍정",
    reportMixed: "혼합",
    reportNegative: "부정",
    feedbackShare: "보고 {{total}}건 ({{pct}}% 긍정)",
    feedbackOneReport: "보고 1건",
    feedbackNoReports: "아직 공개 보고 없음",
    borderlineRange:
      "이 등급은 경계선상에 있습니다. 한 라운드를 제외하면 점수는 {{low}}에서 {{high}} 사이입니다.",
    partlyTested: "{{done}}% 테스트 완료.",
    theGood: "좋은 점",
    theBad: "아쉬운 점",
  },
  col: {
    overall: "종합",
    features: "기능",
    compatibility: "호환성",
    performance: "성능",
    userFeedback: "사용자 피드백",
    development: "개발",
    rawSupport: "RAW 지원",
  },
  status: {
    notTested: "테스트하지 않음",
    notGraded: "등급 없음",
    notCompared: "비교하지 않음",
    cantTestYet: "아직 테스트할 수 없음",
    tooFewReports: "후기가 너무 적음",
    notEnoughReviews: "아직 리뷰가 충분하지 않습니다",
    new: "신규",
    noDatedReleases: "날짜가 있는 릴리스 없음",
    couldntCheck: "확인할 수 없음",
    doesNotApply: "해당 없음",
    noLongerAvailable: "더 이상 사용할 수 없음",
  },
  section: {
    interface: "앱",
    matrix: "기능",
    fileCompatibility: "호환성",
    performance: "성능",
    workflows: "사용해 보면 어떤가요?",
    prices: "가격",
    reports: "사용자 피드백",
    development: "개발",
    customization: "맞춤화",
    editorMods: "모드",
    mods: "모드",
    recommendation: "전환하는 게 좋을까요?",
    questions: "자주 묻는 질문",
    scoring: "등급 산정 방식",
  },
  prices: {
    heading: "가격은 얼마인가요?",
    free: "무료",
    freeTier: "무료 요금제",
    freeNonCommercial: "비상업적 용도는 무료",
    freeAppHosted: "무료 앱, 10 GB 호스팅 무료",
    freeAppAi: "앱 무료, AI는 유료일 수 있음",
    freeServerExtra: "소프트웨어 무료, 서버 비용 별도",
    includedWithMac: "Mac에 포함",
    unavailable: "이용할 수 없음",
    perMonth: "월 {{price}}",
    perYear: "연 {{price}}",
    once: "1회 결제 {{price}}",
  },
  features: {
    gradedCount:
      "핵심 기능 {{core}}개만 평가에 반영했습니다. 나머지 {{extra}}개는 참고용입니다.",
    showAllFeatures: "모든 기능 {{count}}개 표시",
    showAllTasks: "모든 작업 {{count}}개 표시",
    heading: "기능 비교",
    feature: "기능",
    supported: "지원됨",
    partial: "부분 지원",
    unavailable: "사용할 수 없음",
    unverified: "확인되지 않음",
    withMod: "mod 적용 시",
    showSummary: "요약 보기",
    seeFullReport: "모든 기능 보기",
    permalink: "이 기능 링크",
    scroll: "모든 앱을 보려면 표를 옆으로 밀어 보세요.",
    method: "기능 지원 여부 확인 방식",
    diagramTests: "다이어그램 라이브러리 결과",
    handsOn: "직접 테스트",
    source: "출처",
    mod: "Mod",
    additionalHeading: "추가 기능",
    showFirstFeatures: "처음 {{limit}}개 기능 표시",
    showFirstTasks: "처음 {{limit}}개 작업 표시",
  },
  psdFidelity: {
    seeAll: "{{summary}} 모두 보기",
    resultFiles: "파일 및 결과 {{count}}개",
    viewSourceFile: "원본 파일 보기",
    sample: "샘플 파일 선택",
    psdHeading: "PSD 호환성",
    exampleScope:
      "오메가 성운의 레이어 사진인 이 별도 예시에서 먼지 구름의 색상을 비교해 보세요.",
    omegaName: "오메가 성운",
    omegaSourceLabel: "Hubble 프로젝트 다운로드",
    omegaResultText:
      "적색 노출의 보정 레이어를 숨기자 두 편집기 모두에서 따뜻한 색감의 먼지 구름이 파란색으로 변했습니다.",
    omegaOriginal: "원본",
    omegaPhotoCraftMac: "Mac용 PhotoCraft",
    templateMethod:
      "템플릿은 두 디자인 사이트의 무료 Photoshop 파일입니다. 앱은 PhotoCraft 웹 버전 0.24.6과 Compositor 1.9.5였습니다. 각 템플릿이 앱과 Photoshop에서 어떻게 보이는지 비교했습니다. 그런 다음 앱에서 한 가지 편집을 하고 PSD로 저장하여, Photoshop에서 같은 편집을 한 결과와 비교했습니다. 스크립트로 각 편집이 반영되었는지 확인했습니다. 두 명의 AI 검토자가 어느 앱이 만들었는지 모르는 상태로 그림을 비교했습니다. 의견이 엇갈리면 세 번째 검토자가 결정했습니다. 원래 20개 템플릿을 계획했지만 검사를 통과한 것은 19개뿐이었습니다. 다운로드 하나는 평소 100 MB 제한보다 컸습니다. 다른 파일들이 제외된 뒤 이를 포함하기 위해 제한을 250 MB로 높였습니다. PhotoCraft에서 실패한 템플릿의 주요 문제: 파일을 열었을 때 질감, 광택 또는 음영이 빠지거나 평평해졌습니다(3개). 세 파일 모두 저장한 사본은 Photoshop에서 제대로 보였습니다. Compositor에서 실패한 템플릿의 주요 문제: 질감, 빛 또는 음영이 빠지거나 평평해졌고(7개), 색상이 뚜렷이 달랐습니다(2개).",
    gradeLabel:
      "PhotoCraft는 비교 가능한 22개 파일 중 17개를 통과했습니다. Compositor는 9개를 통과했습니다. 그 9개 중 5개는 색상 보정이 사라지거나 스마트 오브젝트, 모양, 칠 레이어가 일반 픽셀로 바뀌어 편집하기 어려워졌습니다. 이 {{total}}개의 작은 샘플 파일은 등급에 반영되지 않습니다.",
    soloGrade:
      "이 {{total}}개의 작은 샘플 파일은 등급에 반영되지 않습니다. 색조와 채도 변경은 Photoshop에서도 여전히 다르게 보일 수 있습니다.",
    soloHandoff:
      "PhotoCraft의 PSD 26개 모두 레이어가 유지된 채 Photoshop에서 다시 열렸습니다. 빈 레이어 하나만 추가하는 편집을 했기 때문에 이 결과에는 마스크, 텍스트 또는 필터 변경 사항이 포함되지 않습니다.",
    handoff: "두 Mac 앱 비교",
    existing:
      "PhotoCraft에서 저장한 26개 파일 모두 Photoshop에서 다시 열렸습니다. 빈 레이어 하나만 추가하는 편집을 했습니다. 패턴과 색조/채도 보정에서는 여전히 색상이 달라질 수 있었습니다.",
    breakdown: "PSD 파일 {{total}}개의 색상 차이",
    uncounted:
      "이 결과에는 32-bit 이미지나 대지(아트보드)가 포함되지 않습니다.",
    identical: "동일",
    accepted: "작은 차이",
    outside: "큰 차이",
    psdGrade: "PhotoCraft · 최대 차이",
    compositorPsdGrade: "Compositor · 최대 차이",
    pass: "통과",
    fail: "실패",
    unscored: "비교하지 않음",
    rejected: "제외됨",
    exact: "정확히 일치",
    sizeDiffers: "크기 다름",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "파일 확인 방식",
    compareCode: "픽셀 비교 코드",
    comparison:
      "PSD가 정상적으로 보이더라도 편집하기 더 어려워질 수 있습니다. 통과하려면 두 편집기 모두에서 이미지가 올바르게 보여야 하고, Photoshop으로 돌아왔을 때 추가한 레이어가 그대로 유지되어야 했습니다.",
    compositor:
      "Compositor는 32-bit 파일 3개를 열지 못했습니다. 대부분의 변경 사항에 대해 경고를 표시했고, 명도/대비, 노출, 반전, 한계값 레이어를 건너뛰었으며, 곡선 레이어에서는 눈에 띄는 효과가 나타나지 않았습니다.",
    posterScope:
      "별도 예시에서 Compositor 2.1.1은 성운의 색상을 바꾸고 도시 이름을 잘라냈으며, 1.9.5는 내보내기 시 포스터 제목을 픽셀로 변환했습니다. 도시 이름, 마스크, 누끼 및 브러시 비교에는 Mac용 PhotoCraft 앱을 사용했습니다.",
    sampleScope:
      "26개의 오픈 소스 샘플은 각각 하나의 기능만 따로 테스트하므로, 이 결과로 대규모 프로젝트가 어떻게 열리는지는 알 수 없습니다. Mac용 PhotoCraft 0.24.6과 Compositor 2.1.1에서 수행한 편집은 빈 레이어 추가뿐이었으므로 마스크, 텍스트 또는 필터 변경 사항은 테스트하지 않았습니다.",
    exclusions:
      "32-bit 파일 3개는 다른 색상 비교 방식이 필요했고, 대지(아트보드) 파일 1개는 다른 크기로 내보내졌습니다. 이 4개 파일은 제외했습니다.",
    photoshopMisses:
      "원래 PhotoCraft 테스트에서는 패턴과 Hue/Saturation에서 약 열 픽셀 중 하나가 기준을 넘었습니다. 나머지 세 건의 차이는 마스크, 클리핑, 블렌딩과 관련되었습니다. Agent-Native Desktop 0.2.2541에서 Hue/Saturation 파일을 다시 테스트하자 Photoshop이 저장한 이미지와 8단계 넘게 차이 나는 픽셀 비율이 10.25%에서 2.33%로 줄었습니다. 왼쪽 색상은 여전히 달랐습니다.",
    omegaResult:
      "적색 노출 보정을 숨긴 상태에서 Photoshop과 Mac용 PhotoCraft에서 내보낸 오메가 성운 이미지는 색상 채널당 최대 6단계 차이를 보였습니다.",
    thresholdKey:
      "통과 또는 실패 아래의 숫자는 앱 내부와 저장 후 Photoshop에서 다시 열었을 때 중 더 큰 색상 차이를 나타냅니다. 이 샘플들은 위의 아트워크와는 별개입니다.",
    psdMethod:
      "모든 픽셀의 빨강, 초록, 파랑 값을 0에서 255까지의 척도로 비교했습니다. 아래 백분율은 PhotoCraft 내보내기 결과에서 어느 채널이든 8단계 이상 차이를 보인 영역의 비율을 나타냅니다.",
    compositorCopies:
      "Compositor 2.1.1은 같은 26개 파일 중 23개를 열었으며, 명도/대비, 노출, 반전, 한계값 레이어를 건너뛰고 곡선 레이어에서는 효과를 표시하지 않았습니다. 이미 잘못 보이는 사본은 저장하지 않았습니다.",
    psdFile: "원본 PSD",
    threshold: "PhotoCraft · 허용 범위 초과 영역",
    whatWeChecked: "확인한 항목",
    switchHeading: "Photoshop에서 {{apps}}(으)로 무엇을 가져올 수 있나요?",
    switchOr: "{{a}} 또는 {{b}}",
    switchBring: "가져오는 항목",
    switchLead:
      "**먼저 그림자, 질감, 광택을 확인하세요.** PhotoCraft도 Compositor도 Photoshop의 모든 효과를 재현하지는 못합니다.",
    switchRowTemplates: "Photoshop 템플릿",
    switchLookedRight: "{{total}}개 중 {{passed}}개가 정상적으로 보임",
    switchRowLayer: "템플릿에서 레이어 하나 이동 또는 숨기기",
    switchKeptEditable: "유지됨, 계속 편집 가능",
    switchKeptLessEditable: "유지되지만 편집 제약 있음",
    switchRow32Bit: "32-bit PSD",
    switchOpenedSmall: "작은 테스트 파일 열기 성공",
    switchDidntOpen: "열리지 않음",
    switchNoteWebSamples:
      "**대부분의 색상은 일치하거나 비슷합니다.** 작은 샘플 파일 중 몇 개는 뚜렷이 다르게 보였으니, 틀리면 안 되는 색상은 꼭 확인하세요. ",
    switchNoteResultsLink: "결과",
    switchNoteBackInPs:
      "**PhotoCraft에서 다르게 보이는 파일도 Photoshop으로 돌아오면 제대로 보일 수 있습니다.** 파일을 돌려보내기 전에 Photoshop에서 직접 편집 결과를 확인하세요. ",
    switchNoteBackInPsLink: "Photoshop에서 다시 연 파일",
    photoshopVerdict:
      "**익숙한 레이어와 단축키를 원한다면 PhotoCraft를 선택하세요.** 수정을 위해 레이어가 포함된 PSD를 다시 보낼 수 있지만, 먼저 Photoshop에서 확인하세요.\n\n더 단순한 작업 공간을 선호하고 주로 완성된 이미지를 전달한다면 Mac에서 빠른 편집용으로 Compositor를 선택하세요. 필터와 스크립팅에는 GIMP가 적합합니다.\n\n클라이언트가 PSD의 모든 요소를 편집 가능한 상태로 유지해야 하거나 팀이 플러그인, 액션, 재사용 가능한 스마트 오브젝트 목업에 의존한다면 Photoshop을 유지하세요.",
    furtherReading: "참고 자료",
    viewSources: "출처 보기",
    hideSources: "출처 숨기기",
    voiceLabel: "두 편집기에서 비교한 명함 목업",
    voiceBody:
      "Polygonus의 테스트에서 PhotoCraft가 파일을 저장한 뒤에도 Photoshop CC 2015는 텍스트와 스마트 오브젝트를 계속 편집할 수 있었습니다. 다만 PhotoCraft 0.23.1 내부에서 텍스트를 편집하면 스타일이 초기화되었습니다.",
    source0: "PhotoCraft의 PSD 호환성 테스트",
    source1: "PhotoCraft의 플러그인 및 형식 미지원 항목",
    source2: "PhotoCraft 0.15.1을 사용한 Photoshop 다시 열기 테스트",
    source3: "Adobe 스마트 오브젝트 안내서",
    source4: "Photoshop 일괄 처리",
    source5: "Adobe 플랜 및 가격",
  },
} satisfies PluralLocaleMessages;

export default koKR;
