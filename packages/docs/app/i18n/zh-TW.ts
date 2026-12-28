export { default as about } from "./guides/zh-TW/app-about.json";
export { default as modBenefits } from "./guides/zh-TW/mod-benefits.json";
const messages = {
  alternatives: {
    intro:
      "哪款應用程式能取代你目前用的工具？比較功能和支援的檔案格式，看看哪些操作需要調整。",
    linkTitle: "{{product}} 的替代方案",
    hub: "開放原始碼替代方案",
    title: "{{product}} 的開放原始碼替代方案",
    workflow: "主要功能",
    compare: "比較",
    diagram: {
      title: "tldraw 與 Excalidraw 比較",
      test: "剪貼簿相容性",
      steps:
        "用對應的編輯器開啟任一檔案，拖曳「Triage」方框，兩支箭頭應該會跟著移動。我們將三個方框從 Excalidraw 複製到 tldraw，分別儲存兩張圖後重新開啟。三個標籤都保留下來，方框移動 130 像素時，兩支箭頭也跟著移動。",
      colors: "填滿色彩",
      fix: "原本的藍色、紫色和綠色填滿色彩在 tldraw 中都變成了灰色。我們只在 Excalidraw 中更改填滿色彩，然後重新複製。這次仍能分辨三種顏色。如果用顏色表示狀態，建議同時保留文字標籤。",
      original: "Excalidraw 原圖",
      imported: "貼到 tldraw 後",
      retry: "更換調色盤後",
      files: "下載第二組檔案",
      method:
        "在本機使用 Excalidraw 0.18.1 和 tldraw 5.7.0 測試，模擬瀏覽器的貼上操作。結果可能因版本而異。",
      download: "下載 {{file}}",
    },
    trials: {
      granola:
        "Meetily、Anarlog 和 Yogurt 可以在你自己的電腦上摘要通話。先錄一段簡短的練習通話，再核對其中的姓名和日期。",
      "wispr-flow":
        "在我們的 Linux 測試中，Hex 在游標處貼上、去除了贅字，並持續離線運作。Handy 是簡單的離線聽寫，OpenWhispr 則增加了清理與翻譯。無論您選擇哪款應用程式，都請在每個應用程式中說同一個名字和同一句話，並檢查寫出的名字，包括您已加入詞彙的名字。",
      "openai-skydive":
        "Freefall、Opensky、DeskDive 和 LocalDive 都使用你選擇的模型在本機運行。在我們的 Linux 測試中，沒有一個更改了測試儲存格，因此請先親自執行一項小任務再依賴它們。",
      tldraw:
        "想和同事一起快速畫出構想，可以用 Excalidraw，它支援端對端加密的即時協作。若要在同一個檔案裡分頁整理多張圖，tldraw 更方便。",
      "google-docs":
        "在 WordCraft 中開啟副本，使用追蹤修訂功能審閱文件。如果團隊需要即時共同編輯，請先確認這項功能再轉移。",
      outlook:
        "MailCraft 將郵件、行程、聯絡人和工作事項集中在一個視窗。瀏覽器版會開啟離線的範例收件匣，讓你無需連接帳號即可探索版面配置。在 Mac 上，Get 會建立 Mac 版。",
      figma:
        "用 OpenPencil 開啟現有的 Figma 檔案。轉移共用元件庫前，先在 FigCraft 中連結兩個畫面，製作可點擊的原型。",
      "google-photos": "在 Linux x64 上建立相簿，檢查時間軸和喜好項目。",
      finder: "開啟相片資料夾，切換磚塊與清單檢視。",
      sibelius: "輸入一段簡短的樂譜，檢查播放與記譜效果。",
      superhuman: "用鍵盤封存一則對話，再搜尋看看。",
      "apple-notes": "替三則筆記加標籤，再用內文中的詞搜尋。",
      chatgpt: "先連接自己的模型，再比較常用提示詞的回覆。",
      arc: "開啟兩個工作區，重新啟動後檢查還原了哪些分頁。",
      dropbox: "在兩部裝置間同步測試資料夾，再讓一部離線。",
      pitch: "用 React 製作一張互動投影片，在簡報螢幕上試播。",
      typora: "編輯 Markdown 表格和程式碼區塊，檢查即時預覽。",
      "google-chrome": "啟用追蹤器封鎖後，檢查登入與結帳流程。",
      onenote: "NoteCraft 會將筆記保存在你電腦上的應用程式內。",
      "google-sheets":
        "測試公式與篩選器。此版 Univer 無法匯入或匯出 Excel 檔案。",
      "vs-code":
        "VS Code (OSS) 讓你在同一個視窗中使用 Git 和終端機。你可以在 Open VSX 上尋找需要的擴充功能。在搭載 Apple 晶片的 Mac 上，還可以選擇支援 Vim 操作的 Lapce，或採用 Swift 原生介面的 CodeEdit。",
      warp: "分割終端機，在兩個窗格測試常用快捷鍵。",
      "claude-code": "連接模型供應商，要求做一項小修改並檢查差異。",
      manus: "啟用頻道或排程工作前，先檢查本機工作階段。",
      conductor: "請代理程式編輯一個檔案，比對說明與 Git 差異。",
      "dbdiagram-io": "關聯兩張資料表，檢查產生的 SQL 中的外部索引鍵。",
      tableplus: "在 DBeaver 執行唯讀查詢並檢查欄位類型。",
      amplitude: "連接自己的 PostHog Cloud 專案，比較相同期間的漏斗資料。",
      omnigraffle: "替 DOT 圖新增分支，檢查自動排版。",
      midjourney: "執行入門工作流程，再檢查影像生成需要的模型檔與記憶體。",
      "final-cut-pro": "剪輯雙機位訪談，檢查切換鏡頭時的對白同步。",
      "ableton-live": "疊加節拍和旋律，聽聽循環銜接處是否有空隙。",
      photoshop:
        "編輯分層 PSD 副本的遮色片，重新開啟檔案並比較邊緣與混合效果。",
      illustrator: "試用含巢狀路徑的標誌，檢查印刷尺寸下的曲線和 16 像素圖示。",
      notion: "用筆記和資料庫重建一個專案，檢查關聯記錄和團隊權限。",
      capcut: "配合音樂剪輯直式短片，在手機上檢查構圖和影音同步。",
      gmail: "保留 Gmail 帳號，回覆一封郵件，查看兩個用戶端的寄件備份。",
      "google-calendar":
        "保留 Google 帳號，跨時區比對兩個日曆中下次週期性會議的時間。",
      miro: "和同事畫一棵決策樹，評估需要手繪還是能用文字編輯的圖表。",
      "premiere-pro": "剪輯含對話和配樂的場景，逐一檢查剪接點的影音同步。",
      pixelmator: "用一張人像比較遮色片編輯和原始相片調色。",
      lightroom: "處理一張逆光 RAW 相片，檢查陰影細節和膚色。",
      "after-effects": "重做一段片頭，在背景影片上檢查節奏和透明度。",
      indesign: "為跨頁版面加入跨欄標題，列印檢查換行、出血和邊界。",
      acrobat: "在 PDF 副本中移動兩頁，檢查連結、文字選取和保護設定。",
      powerpoint: "重做一張含自訂字型和圖表的投影片，在簡報螢幕上檢查換行。",
      excel: "複製含公式的工作表，修改輸入值並比較總計、日期和四捨五入結果。",
      word: "排版含標題和表格的文件，在另一台電腦上比較分頁和字型。",
      todoist: "安排三個期限不同的工作，記錄工時並查看哪些工作延續到明天。",
      loom: "錄製簡短教學，檢查小字、麥克風音質和連結存取權限。",
      cursor: "在測試專案中要求小幅修改，檢查差異並執行測試後再接受。",
      datagrip: "以唯讀方式連線至範例資料庫，比較查詢結果和欄位類型。",
      lucidchart: "畫出一對多關聯，確定需要可編輯的圖表、SQL 還是文字原始碼。",
      tinypng: "壓縮透明標誌和相片，比較檔案大小並按原尺寸檢查邊緣。",
      audition: "搭配背景音錄製人聲，戴耳機檢查削波和突兀的轉場。",
      autocad: "繪製標註尺寸的零件，列印後檢查單位、尺寸和比例。",
      solidworks: "為有兩個孔的支架建模，改變一個尺寸並檢查約束是否仍有效。",
      "substance-3d-painter":
        "跨 UV 接縫繪製，從多個角度檢查效果後再為整個模型繪製紋理。",
      "substance-3d-designer":
        "建立可平鋪材質，調整縮放比例，在不同光照下檢查接縫。",
    },
  },
  guides: {
    mods: "模組",
    appTitle: "使用你的第一個桌面應用程式",
    appIntro:
      "在配備 Apple 晶片的 Mac 上試用 FigCraft。不必連接 AI 服務商就能繪圖並儲存。",
    install: "安裝 Agent-Native",
    installBody:
      "打開下載的 DMG，將 Agent-Native 拖到「應用程式」並從那裡啟動。依序選擇 Set up later 和 Start without an agent 可略過設定。",
    open: "打開 FigCraft",
    openBody:
      "開啟「應用程式與模組」（舊版稱為「Store」），找到 FigCraft，選擇 Get。從 My Apps 打開它，建立檔案並畫一個矩形。",
    save: "儲存並重新開啟",
    saveBody:
      "按 ⌘S，選擇檔案夾並確認儲存。若取消，請再按 ⌘S。關閉檔案，透過 File → Open 查看剛才的圖形。",
  },
  store: {
    comfyResizeAlt: "ComfyUI 的尺寸調整步驟和旁邊縮小後的蝴蝶照片",
    comfyResizeCaption:
      "ComfyUI 調整一張蝴蝶照片的大小並顯示結果。這個過程沒有使用模型。",
    clipsChaptersAlt:
      "Clips 的「Copy chapters」模組顯示五個章節的標題和開始時間。",
    clipsLoopAlt:
      "Clips 的「Loop selection」模組會重複播放逐字稿中反白選取的片段。",
    cliTitle: "讓代理程式幫你改造應用程式",
    cliBody:
      "安裝一次技能，然後請程式設計代理程式下載應用程式、套用模組並啟動你的副本。",
    cliSetup: "查看技能與 CLI 指南",
    cliTerminal: "終端機",
    cliSkills: "代理技能",
    macApp: "Mac 版應用。",
    exampleAnswer: "範例回答。",
    fullComparison: "查看完整比較",
    modsIntro: "你可以透過模組新增功能，或改變應用程式的外觀和操作方式。",
    modsDescription:
      "依應用程式或工作尋找模組，瞭解變更內容並在 Agent-Native 中開啟。",
    modsWhat: {
      heading: "讓應用程式照你的方式運作",
      intro:
        "想給照片多留一點空間，或在編輯器中加入新工具？從下方挑選模組，或請 AI 代理程式幫你製作。",
      all: "全部",
      title: "用模組自訂開放原始碼應用程式",
      body: "加入別人製作的模組，或描述你想要的變更，讓代理程式來完成。你可以隨時移除模組，也可以分享自己的模組供他人使用。「應用程式與模組」中的許多免費開源應用程式都支援模組。",
      developers:
        "對開發者來說，它就像一個管理應用程式原始碼變更的套件管理工具。",
      guide: "模組的運作方式",
      darkroomBefore: "一張高山湖泊照片，上方是選單，右側是固定的面板。",
      darkroomAfter: "同一張照片填滿視窗，色彩面板和工具浮在上方。",
      with: "{{app}} + {{mod}} 模組",
    },
    univerLimit: "此版本的 Univer 無法匯入或匯出 Excel 檔案。",
    modGuides: {
      "actual-budget-check-balances": {
        task: "匯入前檢查 YNAB 匯出檔案",
        workflow:
          "選擇 Import my budget → nYNAB → Check balances without importing，然後選取預算計畫的 JSON 匯出檔案。記錄餘額與交易總額不一致的帳戶會排在最前面，並標為 Different。總額包含未來日期的交易，因此差異可能與匯出日期有關。返回並重新選擇檔案之前，不會匯入任何內容。",
        alt: "Check balances 視窗列出三個帳戶，Everyday Card 標為 Different，另外兩個標為 Matches。",
      },
      "actual-budget-find-repeats": {
        task: "找出可能重複輸入的付款",
        workflow:
          "開啟一個帳戶，清除搜尋和篩選條件，然後在帳戶選單中選擇 Find possible duplicates。收款人、日期和金額都相同的付款或存款會上下相鄰顯示。兩筆相同的交易可能都是真實的，刪除前先查看備註。修改交易後，重新檢查。",
        alt: "Everyday Card 篩選出付給電影院、加油站和食品店的三組相同付款。",
      },
      "mailcraft-split-inbox": {
        task: "在 MailCraft 範例收件匣中試用分頁標籤",
        workflow:
          "在範例收件匣中開啟 By Date 選單，選擇 Split inbox。在郵件上方切換 Direct 和 Lists。按 Esc 即可在不移動郵件的情況下重新一起檢視所有範例郵件。",
        alt: "MailCraft 範例收件匣的 Direct 分頁，只有同事寄來的郵件，沒有電子報。",
        detailAlt: "同一收件匣的 Lists 分頁，顯示電子報和自動通知。",
      },
      "figcraft-swatch-pinning": {
        task: "讓品牌色一點就能套用",
        workflow:
          "選取一個圖層，開啟它的 Fill 檢色器。在色票上按右鍵，選擇 Pin swatch。釘選的色票會移到最前面並加上外框，就像這裡的藍綠色、靛藍色和紅色。點選任一色票即可套用。若要取消釘選，在它上面按右鍵並選擇 Unpin swatch。",
        alt: "檢色器的色票格開頭有三個加了外框的釘選色票，並開啟了 Pin swatch 選單。",
      },
      "figcraft-export-presets": {
        task: "以三種 PNG 尺寸匯出海報",
        workflow:
          "選取 Festival poster，按一下 Export 旁的 +。開啟 Presets，選擇 PNG 1x, 2x, 3x。會得到三列設定，較大的兩個尺寸帶有 @2x 和 @3x 後綴。點選 Export Festival poster。若要移除這組設定，再次選擇已勾選的項目，或復原上一次的選擇。",
        alt: "選取的節慶海報，收合的 Presets 按鈕下方有 1x、2x 和 3x 三列 PNG 匯出設定。",
      },
      "code-server-modern-workbench": {
        task: "不離開程式碼就能詢問一個函式",
        workflow:
          "反白 welcome.ts 的第 24–27 行，按 Cmd+K，在 Windows 和 Linux 上按 Ctrl+K。輸入你的問題，確認 @welcome.ts:24-27 標籤，然後按 Return 鍵。Agents 面板會開啟並填好你的問題，等你送出。按 Esc 鍵關閉提問框。",
        alt: "反白函式上方的提問框，標有 @welcome.ts:24-27。",
      },
      "excalidraw-select-branch": {
        task: "幫公路旅行流程圖中的一站換顏色",
        workflow:
          "在 Newport 方塊上按右鍵，選擇 Select branch。Newport、Crab lunch 以及兩者之間的箭頭會被選取。在「背景」那一列點選黃色色票，兩個方塊都會變成淺黃色。點選「復原」可改回粉紅色。你也可以拖曳選取的內容，點一下畫布空白處則取消選取。",
        alt: "照片上傳的 Excalidraw 流程圖，Receive photo 方塊及其下方的所有方塊作為一個分支被選取。",
      },
      "excalidraw-dark": {
        task: "在夜裡查看海岸之旅畫板",
        workflow:
          "將 Desktop 切換為深色主題並開啟畫板。畫布變成純黑色，文字變成淺色，而 Point Montara 的照片保持自然色彩。淺藍的天空變成深藏青色，紅色、藍色和綠色便條的顏色變得更濃。儲存的顏色維持不變，將 Desktop 切回淺色主題，畫板也會恢復淺色。",
        alt: "一張標題為 The lighthouse coast 的黑色 Excalidraw 畫板：夜色中的手繪燈塔旁是一張色彩自然的 Point Montara 照片，還有週五、週六和週日的紅色、藍色、綠色便條。",
      },
      "excalidraw-insert-equation": {
        task: "把標準差公式放到畫板上",
        workflow:
          "開啟工具列中的「更多工具」，選擇 Equation。把 LaTeX 欄位中的範例換成下方的範本。預覽出現後，按 Enter。公式會放到畫板上，包含 σ、一個長根號，以及從 i = 1 到 N 的總和。若要關閉輸入框而不加入任何內容，請點選「取消」。",
        alt: "標題為 Population standard deviation 的深色 Excalidraw 畫板，一個關於分數的藍色問題下方是以大字排版、帶根號的 sigma 公式。",
      },
      "squoosh-crop-freely": {
        task: "把山峰照片裁切到山脊部分",
        workflow:
          "在 Edit 面板中點選 Crop。拖曳裁切框的角和邊，讓它框住山脊，或在框內拖曳來移動它。在框外拖曳會畫出新的框。留意下方的尺寸，例如 640 × 440 px。點選 Apply 裁切兩側畫面，或按 Escape 鍵讓照片維持原狀。要恢復整張照片，請再次點選 Crop，然後依序點選 Reset 和 Apply。",
        alt: "Squoosh 中一張裁切到山脊局部的山峰照片，Edit 面板的 Crop 旁顯示 640 × 440。",
      },
      "photocraft-keep-the-warp": {
        task: "替換彎曲圖片並保持其彎曲",
        workflow:
          "開啟 PSD，選擇彎曲的智能物件，然後選擇替換內容。選擇新圖片，它會沿著同一條曲線。復原可回復舊圖片，重做可回復新圖片。儲存並重新開啟 PSD，彎曲仍在。圖中的波浪效果使用了 4×2 變形網格。",
        alt: "Sheet — 在 PhotoCraft 中，對彎曲的智能物件執行替換內容後，綠色與金色的星雲沿著同一波形彎曲。",
        beforeAlt: "未安裝模組時，Sheet 圖層中替換後的星雲是平的。",
      },
      "photocraft-smooth-brush": {
        task: "畫出轉角不明顯的快速曲線",
        workflow:
          "用小筆刷快速畫一條曲線，然後復原這一筆。分別在啟用和停用此模組時沿著相同路徑繪製。啟用後，轉彎處看起來更圓滑。",
        alt: "在 PhotoCraft 中，用小畫筆在蒙塔拉燈塔照片的天空上快速畫出一條黑色花體曲線。使用平滑畫筆後，曲線更圓滑。",
        beforeAlt:
          "未安裝平滑畫筆的 PhotoCraft 中，同一條黑色花體曲線在滑鼠位置相接處會顯示轉角。",
      },
      "photocraft-check-fringes": {
        task: "找出去背邊緣的光暈",
        workflow:
          "在 Select and Mask 中，勾選 View Mode 下的 Check fringes。這張海岸去背圖顯示「24 light · 0 dark halo regions」。點選清單中的「Light halo · 1140 px」，即可放大檢視該處邊緣。取消勾選 Check fringes 可回到原本的檢視。這項檢查不會改動任何像素。",
        alt: "PhotoCraft 的 Select and Mask 中開啟了 Check fringes：深色襯底上的相機去背圖，光暈區域以青色和洋紅色框出，並列出各個區域。",
      },
      "lightcraft-focus-peaking": {
        task: "檢查哪些細節拍得清晰",
        workflow:
          "在 Loupe 中開啟一張照片，選擇 View → Loupe Overlay → Focus Peaking。琥珀色標記會勾勒出最清晰的樹木邊緣和水中倒影，較柔和的區域則沒有標記。按 Esc 鍵關閉標記。照片和已做的編輯維持不變。",
        alt: "LightCraft 中一張常綠樹倒映在湖面上的風景照片，樹木邊緣和水中倒影上有琥珀色的對焦峰值標記。",
      },
      "lightcraft-blink-compare": {
        task: "在兩版山景照片之間來回切換",
        workflow:
          "選取兩張照片後，選擇 View → Compare，再選擇 View → Before/After → Blink Compare。兩張照片會在同一位置不斷交替，標籤會標明目前顯示的是哪一張，這裡是「Candidate · Matterhorn.png」。留意山脊和雲層是否有位移。按 Esc 鍵回到並排檢視。閃爍比較不會評分，也不會修改任何內容。",
        alt: "LightCraft 在單一窗格中顯示一張紫色花朵照片，標示 Candidate · LC01249.JPG，下方的底片列中有這張照片的兩個版本。",
      },
      "vectorcraft-compare-gaps": {
        task: "找出一列中間距過寬的徽章",
        workflow:
          "選取中間一列的六個徽章，選擇 Object → Align → Compare Gaps。過寬的間距會被橘色色帶填滿，標籤為「Gap 48 px, typical 24 px」，狀態列顯示它是 5 個間隙中的第 4 個。按 Esc 鍵清除色帶。圖形和選取範圍維持原狀。",
        alt: "VectorCraft 中一列六個選取的彩色色塊，一處較寬的間距中有橘色色帶，標籤為 Gap 48 px, typical 24 px。",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "匯出 PNG 前抓出半像素邊緣",
        workflow:
          "不選取任何物件，選擇 File → Export → Flag Fractional Edges 檢查整張圖稿。此時狀態列顯示「3 objects have fractional edges at 1x」。將游標停在上面可查看清單。標籤會指出每個問題，例如「Cafe: left, right 0.5 px」。圖形不會被移動。按 Esc 鍵清除標記。",
        alt: "VectorCraft 中的三列彩色圖示徽章，其中三個帶有橘色虛線外框和標明非整數像素邊緣的標籤。",
      },
      "squoosh-presets": {
        task: "把照片壓縮成網頁橫幅圖",
        workflow:
          "開啟一張照片，在 Compress 旁的選單中選擇 Web hero。Squoosh 會切換成品質 48 的 AVIF，這張 2.85 MB 的燈塔照片降到 212 kB。Avatar 使用品質 80 的 WebP，結果為 406 kB。把分隔線拖過樹木，比較細節。如果移動 Quality 滑桿，選單會變成 Custom。",
        alt: "Squoosh 中的小貓熊照片，已選取 Web hero 配方，格式為品質 48 的 AVIF，檔案比原圖小 82%。",
      },
      "openpencil-preview-breakpoints": {
        task: "檢查商店頁面在手機上的版面",
        workflow:
          "選取包住頁面的框架，選擇 View → Preview breakpoints。商店頁面會以 390、768 和 1280 像素顯示。頁面上的四件商品在桌機上排成一排，在平板上分成兩排，在手機上疊成一欄。在每個寬度下檢查 Add to bag 按鈕，然後按 Escape 鍵回到編輯。",
        alt: "結帳頁面以 390、768 和 1280 像素的手機、平板和桌機寬度並排顯示。",
      },
      "excalidraw-code-window": {
        task: "在圖表旁展示一個函式",
        workflow:
          "點選工具列中的程式碼視窗按鈕。畫布的空白處會出現一個附範例程式碼的視窗，這裡是在行李清單和照片之間。按兩下程式碼，全選後輸入你自己的內容。按 Escape 鍵結束編輯，就能看到語法上色。要移除視窗，選取它後按 Delete 鍵。",
        alt: "Excalidraw 中的照片上傳流程圖，旁邊是深色程式碼視窗，裡面的 TypeScript 函式會檢查剩餘空間並儲存照片。",
      },
      "photocraft-history-wipe": {
        task: "比較編輯結果與原始照片",
        workflow:
          "開啟 History 面板。頂端清單一開始選取的是開啟檔案時的快照。點選 Pin Wipe。左側顯示藍綠色與黃色的原版海報，右側顯示黑白版本。把控點拖過標題，比較文字效果。按 Escape 鍵關閉比較，你的編輯會保留。",
        alt: "PhotoCraft 中的衝浪電影海報，以分隔線一分為二：左邊是藍綠色與黃色的原版，右邊是黑白編輯版。",
      },
      "excalidraw-slides": {
        task: "用白板簡報一趟公路旅行",
        workflow:
          "在畫布上想展示的每個部分外畫一個框架。按 Alt+P（Mac 上按 Option+P），再用方向鍵在框架之間切換。這趟公路旅行有四個框架，停在 Point Montara 時，角落的計數器顯示 2 / 4。若要從某一站開始，請先選取它的框架。按 Escape 鍵回到畫布。",
        alt: "四張投影片中的第二張是 Point Montara 燈塔，附有便條「Start here. Arrive an hour before sunset.」",
      },
      "photocraft-darkroom": {
        task: "專注照片的色彩",
        workflow:
          "在 Darkroom Layout 中直接看照片本身來判斷色彩調整。在 Color & Tone 中選擇範圍，然後小步移動飽和度滑桿。除了天空也要看山影，避免加深的藍色衝掉岩石的細節。",
        alt: "山湖照片佔據 PhotoCraft 畫布，介於 Layers 面板和 Color Adjustments 面板之間。",
      },
      "appflowy-export-markdown": {
        task: "把筆記資料夾匯出為 Markdown",
        workflow:
          "打開頁面或空間旁的選單，選擇 Export Markdown。選好新資料夾的位置，然後在文字編輯器中打開一個檔案，檢查標題和清單和程式碼區塊。整個工作區請在 Settings 的 Manage data 中開始。資料庫與附件會保留在 AppFlowy 中。",
        detailAlt:
          "Markdown 檔案樹旁開啟了 Release plan.md，顯示匯出的檢查清單、發布計畫表和程式碼區塊。",
        alt: "發佈計畫旁帶清單和表格的 Export Markdown 指令。",
        link: "談論匯出筆記集合的 AppFlowy 使用者",
      },
      "dbeaver-copy-mermaid": {
        task: "把資料庫圖複製到 README",
        workflow:
          "在 DBeaver 的資料庫導覽器中選擇相關表格，右鍵選擇 Copy Mermaid。貼到 README 前，把圖和產生的 Markdown 對照看。欄位變更時可以在程式碼旁把圖當文字編輯。",
        detailAlt:
          "DBeaver 並排顯示客戶、訂單和收據的關聯圖與 Mermaid 程式碼，並提示已複製到剪貼簿。",
        alt: "Teams 和 projects 和 milestones 由外鍵連接，旁邊是 Mermaid 原始碼。",
        link: "請求在 DBeaver 中支援 Mermaid 圖",
      },
      "excalidraw-highlight-words": {
        task: "突出段落中的部分文字",
        workflow:
          "雙擊文字框，只選想標記的詞。在 Highlight 下選擇顏色。截止時間改了就地修改句子。點擊高亮內部可以在不移動段落其餘內容的情況下改色。",
        alt: "三張燈塔照片下方的便條中，before Friday 14 May 以黃色高亮顯示。",
        link: "想要詞級高亮的 Excalidraw 使用者",
      },
      "excalidraw-run-diagram": {
        task: "逐步查看照片上傳流程",
        workflow:
          "點一下 Originals，再按旁邊出現的播放按鈕。光點會沿著箭頭移動，在 Upload topic 分開，到達 Gallery 和 Photo index。把指向 Gallery 的箭頭尖端拖到 Review，再按一次播放按鈕。這次光點會到達 Review。按 Escape 可提前停止。",
        alt: "在 Excalidraw 中，一張照片上傳流程圖逐步播放。箭頭從 Gallery 拖到 Review 後，流程圖會沿著新路徑再播放一次。",
      },
      "excalidraw-paste-table": {
        task: "把試算表儲存格貼為表格",
        workflow:
          "複製帶欄位標題的範圍，貼到畫布上並選擇 Table。雙擊儲存格按 Enter 編輯文字。計畫變化時可以移動整個網格，之後仍可更新單一里程碑。",
        detailAlt:
          "貼到 Excalidraw 畫布上的五月發布計畫表列出了各項工作、負責人、里程碑和進度。",
        alt: "六天的旅行預算以表格形式貼在三座燈塔的照片旁。",
        link: "請求可編輯表格的 Excalidraw 社群",
      },
      "figcraft-compare-gaps": {
        task: "測量卡片之間的間隙",
        workflow:
          "選擇一行同級圖層或其外層框架，選擇 View → Compare gaps。讀取相鄰卡片之間的距離。最後一個間隙是 36 像素，其他是 24 像素，所以能準確看出這一行節奏在哪裡斷了。",
        alt: "四張商品卡片，間隙分別為 24、24 和 36 像素，紅色標出最後一段距離。",
      },
      "figcraft-merge-shades": {
        task: "合併幾乎相同的顏色",
        workflow:
          "選擇要整理的框架，選擇 Edit → Merge shades。FigCraft 會把相似顏色分組，並為每組推薦最常用色。設計系統有指定色就選別的色票，合併前先檢查分組。",
        alt: "帶有相似灰色和紫色和綠色色票分組的 Merge shades 面板旁的財務儀表板。",
        link: "談論如何處理幾乎相同顏色的 Figma 設計師",
      },
      "figcraft-explode-layers": {
        task: "選取被遮住的圖層",
        workflow:
          "傾斜目前的畫框，拉開圖層間的距離。從空隙中選取露出的圖層。文件內容維持不變。",
        beforeAlt: "平面檢視中，畫框內的圖層彼此重疊。",
        alt: "同一個畫框在 3D 檢視中傾斜，圖層之間留有空隙。",
      },
      "figcraft-simulate-colorblindness": {
        task: "檢查頁面中容易混淆的顏色",
        workflow:
          "開啟 View → Color vision，選擇 Deuteranopia。將按鈕和照片與原圖比較。如果某處只靠顏色凸顯，就加上文字標籤或圖示。切回 Normal 可查看原本的配色。",
        alt: "Deuteranopia 預覽下的旅遊頁面，紅色按鈕和紅色花朵變成了橄欖色。",
        beforeAlt:
          "Normal 模式下的同一旅遊頁面，有紅色按鈕、粉色的沙漠天空，以及紅色和黃色的花朵。",
        link: "Figma 設計師使用的色覺工具",
      },
      "figcraft-stress-test-text": {
        task: "翻譯前測試按鈕標籤",
        workflow:
          "選擇一個框架，選擇 Text → Stress test text。旁邊會出現約長 35% 的臨時副本。對比兩個下單按鈕，檢查是否有截斷文字或第二行，再決定留多少空間。",
        alt: "咖啡點單畫面旁是更長的重音版本，標題和按鈕文字已放不下。",
        link: "談論如何跨語言檢查版式的設計團隊",
      },
      "zed-test-screenshot": {
        requires:
          "僅適用於搭載 Apple 晶片的 Mac。需要 Apple 的 Command Line Tools、Rust、CMake、Node.js 22.18 或更新版本，以及 16 GB 可用空間。首次安裝可能需要 20 分鐘。登入資訊和 AI 金鑰會以未加密的形式儲存。以 Zed 原始碼建置，與 Zed 無關聯。",
        task: "查看截圖測試發現了什麼",
        workflow:
          "在裝有 Playwright 並儲存了參考截圖的專案中，按一下測試旁的三角形。如果頁面有變化，圖片會出現在失敗的那一行下方。拖曳即可比較，也可以只顯示有變化的像素。修好頁面後重新執行測試，圖片就會消失。",
        beforeAlt:
          "Zed 中的測試檔案，失敗的那一行下方顯示一家燈具店的圖片。預期的一側有 Buy now 按鈕，實際的一側沒有。",
        alt: "同一個測試，只顯示有變化的像素。缺少的 Buy now 按鈕以紅色輪廓突顯。",
        clipNote: "影片已加速播放。",
      },
      "ghostty-tag-agent": {
        requires:
          "僅適用於搭載 Apple 晶片的 Mac。需要 Xcode 26（含 Metal 工具鏈）、Zig 0.17.0、gettext、Node.js 22.18 或更新版本、3 GB 可用空間，以及已登入的 Claude Code 或 Codex。",
        task: "修改建議的指令",
        workflow:
          "在空白命令列輸入 @claude 或 @codex，詢問錯誤原因。代理程式會解釋錯誤，並在提示字元後填入一個指令。按下 Command-R 即可要求修改。在你按下 Return 鍵之前，不會執行任何指令。",
        beforeAlt:
          "終端機顯示連接埠 3000 已被保留。Claude 在提示字元後填入 PORT=3001 npm run dev，下方有簡短說明。",
        alt: "提出修改後，PORT=3002 npm run dev 已執行，伺服器已在連接埠 3002 上就緒。",
        clipNote: "輸入和等待過程已加速。",
      },
      "ghostty-toggle-tabs": {
        task: "跳回上一個活動終端分頁",
        workflow:
          "打開 Agent-Native 並啟用 macOS 輔助功能存取，在一個 Ghostty 視窗中訪問兩個分頁。按 ⌘B 回到上一個分頁，即使記錄串流正在執行。再按一次回到你的 shell。⌘9 仍會選擇最右邊的分頁。",
        alt: "已切回第 9 個分頁的 shell，第 2 個分頁的記錄仍保持開啟。",
        beforeAlt:
          "同一個 Ghostty 視窗的第 2 個分頁顯示即時記錄，第 9 個分頁則開啟了 shell。",
        link: "請求上一個活動分頁快捷鍵的 Ghostty 請求",
      },
      "opendaw-strip-silence": {
        task: "去掉演唱短語之間的靜默",
        workflow:
          "右鍵音訊區域，選擇 Strip silence。套用編輯前先看陰影間隙。調低 Threshold 保留輕聲，調高 Min gap 保留短呼吸，調整 Fade 柔化切口。保留的短語仍與其他軌道對齊。",
        detailAlt: "六個短語的演唱波形旁有閾值和間隙和淡化控制。",
        alt: "openDAW 中，六段獨立的主唱音訊下方是連續的和聲、電鋼琴、貝斯和鼓聲音軌。",
        link: "談論從錄音片段剪掉停頓的 Ableton 使用者",
      },
      "openpencil-merge-shades": {
        task: "統一所選形狀中的相近顏色",
        workflow:
          "選擇形狀，選擇 Edit → Merge shades。OpenPencil 會比較可見的純色填充和描邊，用每組最常見的顏色。若細微差別是有意保留的，一步就能復原合併。",
        detailAlt:
          "OpenPencil 中選取的三個 Harbor blue 色票，已統一為同一種填色 2563EB。",
        alt: "OpenPencil 中選取的六個圖示背景都已填滿相同的灰色（#404040）。",
        link: "關於整理相似顏色的 Figma 討論",
      },
      "openpencil-remap-fonts": {
        task: "替換字型並對應缺少的字重",
        workflow:
          "選擇 Text → Remap fonts，把範圍設為所選內容或整頁。選擇新字型，然後檢查字重對應。若沒有 Semibold，該行可試 Medium，標題保持 Bold。套用前確認受影響的圖層數。",
        alt: "從 Inter 到 IBM Plex Sans 的字型對應，Semibold 對應為 Medium，涉及十二個圖層。",
        link: "談論在整個設計中替換字型的 Figma 使用者",
      },
      "openpencil-simulate-colorblindness": {
        task: "用不同色覺預覽設計",
        workflow:
          "選擇 View → Color vision → Deuteranopia，查看設計中只靠顏色區分的部分。紅色和綠色可能變成相近的橄欖色和棕色。再試試 Protanopia 和 Tritanopia，然後選擇 Normal 恢復原本的顏色。預覽不會改動文件的填充和描邊。",
        alt: "模擬綠色盲時，表示每月訂單量的兩條線顏色幾乎相同。",
        beforeAlt: "月度訂單圖表旁的 Color vision 選單，帶紅色和綠色系列。",
        link: "設計工作中色覺預覽的討論",
      },
      "vscode-agent-workbench": {
        intro:
          "在程式碼旁聊天，並在獨立視窗中瀏覽代理程式的工作階段。這套外觀專為深色主題設計。使用淺色或高對比主題時，會顯示 VS Code 的標準外觀。",
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git 和 12 GB 可用空間。聊天需要使用你自己的代理程式，其中大多數需要登入。使用 Start Over 或編輯先前的訊息前，請先用 Git 提交你的工作：VS Code 可能會復原代理程式對檔案的變更，你之後在這些檔案中所做的變更也會一併遺失。若要更新，請結束 My Code，執行 npx an-mod@latest remove vscode-agent-workbench --repo vscode，然後再次執行安裝命令。",
        task: "詢問正在閱讀的程式碼",
        workflow:
          "按 Command-I 開啟聊天。選取程式碼後按 Command-L，即可附加到聊天中。按 Command-E 可在編輯器和 Agents 視窗之間切換。畫面中的專案是虛構的。",
        alt: "編輯器採用精簡的深色配置，開啟了名為 tide-clock 的虛構專案。左側是檔案清單，中間是 tide.ts，右側是空白聊天。",
      },
      "vscode-code-move": {
        intro:
          "移到另一個檔案的程式碼看起來像一大段刪除和一大段新增。看著它滑到新位置，然後查看剩下的部分。",
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git 和 12 GB 可用空間。首次安裝約需 5 分鐘。",
        task: "審查在檔案之間移動的程式碼",
        workflow:
          "開啟包含多個檔案的差異，然後按 Option-F7。移動的程式碼行會在兩個檔案中各摺疊成一列。點按檔案名稱可跳到另一端。同時經過修改的行保持可見。",
        alt: "VS Code 中的一個比較，其中一個類別移到了獨立的檔案。程式碼區塊從舊檔案滑到新檔案，並摺疊成一列，標明它來自哪裡。接著這些行恢復顯示。",
      },
      "vscode-pr-map": {
        intro:
          "開啟一個提取要求，每個變更的檔案都會顯示為方塊，並依資料夾分組。變更越多，方塊越大。",
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git。私人提取要求無法透過網址開啟。請改為在你的 Mac 上比較分支。",
        task: "快速掌握大型提取要求",
        workflow:
          "在命令選擇區中選擇 Pull Request Map: Open Comparison，然後貼上公開提取要求的網址。保持比較視窗開啟，關閉 Canvas，然後在命令選擇區中選擇 Pull Request Map: Toggle Map。點按方塊開啟差異，再按 Option-Command-R 將檔案標示為已審查。",
        alt: "地圖上依資料夾排列著 VS Code 某個提取要求中變更的 192 個檔案。選取名稱 throwIfCanceled 後，使用它的檔案保持明亮。其中一個檔案以差異檢視開啟，接著回到地圖。",
      },
      "vscode-peel-stack": {
        intro:
          "將一組堆疊的提取要求顯示為一個差異，再查看每個提取要求各自變更了什麼。",
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git。私人提取要求無法透過網址開啟。請改為在你的 Mac 上比較分支。",
        task: "審查彼此相依的提取要求",
        workflow:
          "在命令選擇區中選擇 Git: Peel the Stack，然後貼上其中一個公開提取要求的網址。按 Enter 查看合併後的差異。將編號向右拉出，再向下拖曳，即可逐一查看提取要求。",
        alt: "21 個 PyTorch 提取要求的清單摺疊成一個合併後的差異。指標拉出第一個編號並向下移動，差異檢視每次顯示一個提取要求。接著清單再次展開。",
      },
      "vscode-canvas": {
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git 和 12 GB 可用空間。首次安裝約需 5 分鐘。",
        task: "沿著連線找到匯入的檔案",
        workflow:
          "選擇 View → Appearance → Toggle Canvas。沿著連線找到匯入的檔案，直接在卡片上編輯。再次選擇 Toggle Canvas 即可回到分頁。",
        alt: "在 VS Code 中，三張燈塔海報和三個程式碼檔案排列在同一塊畫布上。連線將 index.html 與它載入的兩個檔案連在一起。畫面放大到 Heceta Head 海報，然後再縮小。",
      },
      "openpencil-spacing-guides": {
        task: "測量一排圖形之間的間距",
        workflow:
          "把圖形一起選中，選擇 View → Compare gaps，或按 Alt+Shift+R。讀取相鄰圖形之間的像素距離。相同的間距顯示灰色標籤，不同的間距顯示紅色標籤。移動前先看清哪個圖形的位置不對。",
        alt: "一排選取的四個彩色正方形，兩處 24 像素的間距帶灰色標籤，一處 40 像素的間距帶紅色標籤。",
      },
      "openpencil-stress-test-text": {
        task: "查找翻譯版式中溢出的文字",
        workflow:
          "選擇一個框架，按 Alt+Shift+T。OpenPencil 會在右側放一個帶重音的更長臨時副本。檢查試用按鈕，再掃一遍功能清單有沒有多餘行。更長的標籤模擬了膨脹，所以翻譯到來前就能測試版式。",
        alt: "訂閱卡片的兩個版本，顯示更長的試用標籤在右邊緣被截斷。",
        link: "談論在設計中測試更長譯文的團隊",
      },
      "openslide-print-handouts": {
        task: "每頁三張投影片帶筆記列印",
        workflow:
          "打開 Download 並選擇 Print handouts。每張 A4 頁面把三張投影片縮圖和每張投影片八條橫線配在一起。先存 PDF 檢查小號圖表標籤，再印給會場用的份數。較短的最後一頁也留出同樣筆記空間。",
        detailAlt:
          "Open Slide 在 Papercut Zine Fest 2027 投影片上方展開匯出選單，並醒目標示 Print handouts 選項。",
        alt: "兩頁講義，左邊是投影片縮圖，右邊是手寫筆記留白。",
        link: "談論留手寫筆記空間的 PowerPoint 使用者",
      },
      "pdfcraft-find-duplicates": {
        task: "檢查重複頁面",
        workflow:
          "選擇 Edit → Pages → Find duplicate pages。刪除前請逐一核對，取消選取要保留的頁面。",
        alt: "旅遊指南中的岩石海岸照片。",
      },
      "photocraft-layer-names": {
        task: "批次修改圖層名稱",
        workflow:
          "選取圖層，開啟 Layer → Find and Replace Layer Names。取代欄位留空即可移除搜尋的文字。",
        alt: "海岸海報和五個以 Spring 開頭的圖層名稱。",
      },
      "openpencil-copy-all-text": {
        task: "擷取設計文案",
        workflow: "在選取範圍按右鍵，選擇 Copy/Paste as → Copy all text。",
        alt: "有出發時間和預訂按鈕的渡輪卡片。",
      },
      "pdfcraft-find-blanks": {
        task: "在雙面 PDF 掃描中找出空白背面",
        workflow:
          "選擇 Edit → Pages → Find blank pages。PDFCraft 會在本地檢查掃描並選中疑似空白頁。查看選中的縮圖裡有無淡簽名或鉛筆痕或一小段結尾文字。取消選中要保留的頁，再一起刪除其餘頁面。",
        detailAlt: "PDF 頁面縮圖選單中的 Find blank pages 指令。",
        alt: "PDFCraft 並排顯示採購單範例和空白掃描頁，縮圖面板中選取了第 2、4、6 頁。",
        link: "談論如何處理掃描空白頁的 Acrobat 使用者",
      },
      "photocraft-separate-texture": {
        task: "用頻率分離分開質感與色調",
        workflow:
          "在 8-bit RGB 照片中選擇一個可見像素圖層，選擇 Image → Separate texture。在 Tone 預覽中提高 Radius，直到細部消失但大邊緣仍清晰。切到 Texture 檢查細節，然後套用並分別修飾兩個圖層。",
        detailAlt:
          "PhotoCraft 顯示一張柑橘照片，原始背景上方的 Frequency Separation 群組中包含 Texture 和 Tone 兩個圖層。",
        alt: "橘子皮特寫，帶 Tone 預覽和三像素分離半徑。",
        link: "討論 Photoshop 頻率分離的修圖師",
      },
      "excalidraw-tidy-diagram": {
        task: "整理雜亂的流程圖",
        workflow:
          "選取圖形與箭頭，在其中一個圖形上按右鍵，選擇 Tidy diagram。兩個分支會並排對齊，箭頭仍連著原來的圖形。鎖定的圖形不會移動。按復原即可還原原本的配置。",
        beforeAlt:
          "照片上傳流程圖中，方框之間的箭頭互相交叉，有些從其他方框後面穿過。",
        alt: "同一張圖排成四列，箭頭由上而下，互不交叉。",
      },
      "svgedit-merge-shades": {
        task: "合併 SVG 中幾乎相同的填色",
        workflow:
          "在 SVG-Edit 選單中選擇 Merge shades。查看預覽，取消勾選想分開保留的純色填色。按一下 Merge 套用勾選的群組，或按 Esc 取消。復原一次即可還原所有原色。",
        alt: "SVG-Edit 的 Merge shades 對話框將三種相近藍色的五個圖形歸為一組。",
      },
      "squoosh-limit-size": {
        task: "把 JPEG 壓縮到 50 KB 限制內",
        workflow:
          "選擇 MozJPEG，在 Limit size 中輸入 50 KB，按一下 Fit。拖曳分隔線以檢查花瓣細節。如果最低品質仍超出限制，請縮小圖片尺寸再試一次。",
        alt: "Squoosh 中小貓熊照片上的分隔線和 Limit size 輸入欄位。",
      },
      "univer-compare-sheets": {
        task: "比較試算表的兩個版本",
        workflow:
          "右鍵原工作表分頁，選擇 Compare sheets 並選擇修訂版工作表。用產品程式這類穩定識別碼配對列。在對比表中把價格變化與新增或刪除項分開看，重排的報價也更好審查。",
        alt: "對比表顯示新舊價格和差值，以及用顏色標出的新增和刪除列。",
        link: "比較修訂估價的 Excel 使用者",
      },
      "univer-formula-auditor": {
        task: "沿公式追溯到輸入",
        workflow:
          "選擇總計，選擇 Formulas → Audit formulas。在側欄讀中間值，找出第一個意外結果。跟隨 Precedents 看哪些儲存格餵入公式，再看 Dependents 看修正會影響哪些其他總計。",
        detailAlt:
          "Univer 顯示 F9 中的預備金公式參照了各專案小計和 7.5% 的費率，並醒目標示參照 F9 的總預算儲存格。",
        alt: "銷售預測中，計算用到的儲存格在公式和結果旁高亮。",
      },
      "univer-match-names": {
        task: "在兩個名單中匹配公司名稱",
        workflow:
          "選擇第一個名單，右鍵選擇 Match names。選擇第二個範圍並檢查首行是否含標題。依賴結果前先複核不確定的配對。拼寫差異可能指同一公司，相似名稱也可能是不同帳戶。",
        alt: "新工作表區分了已配對、需要複查和未配對的名稱。",
        beforeAlt: "帳單與 CRM 帳戶旁有匹配分數和需要複核的配對數。",
        link: "談論匹配不一致名稱的 Excel 討論",
      },
      "univer-split-rows": {
        task: "把一個儲存格中的清單拆成列",
        workflow:
          "選擇訪客清單欄，右鍵選擇 Split rows。逗號和分號和換行會把名字分開。用雙引號包住 Lee, Kim 這類名字就能保持在一起。新工作表為每位訪客重複活動和時間和房間。",
        alt: "每位訪客一列，名字旁重複活動日期和時間和房間。",
        link: "把參會清單變成列的 Excel 使用者",
      },
      "univer-unpivot-columns": {
        task: "把月度欄位 Unpivot 成列",
        workflow:
          "選擇表格，在上下文選單中選擇 Unpivot columns。保留 Item 作識別碼，查看即時預覽，然後點選 Create sheet。現在每個月份在新工作表中都有自己的一列，包含 Item、Date 和 Value，原表保持不變。",
        alt: "新工作表中，每件物品每月各占一列，包含 Item、Date 和 Value 欄位。",
        beforeAlt: "月度欄位旁是帶有預覽的 Unpivot columns 面板。",
        link: "談論把月度報表變成列的 Excel 討論",
      },
      "zed-compare-syntax": {
        task: "避開格式噪音看程式碼差異",
        workflow:
          "打開有本地改動的檔案，在 Zed 的工作執行器中執行 Compare syntax，或按 ⌥⇧⌘D。對照 Git HEAD 查看變更。格式化重排了整個檔案，改動的計算仍然顯眼。安裝了 Difftastic 時該工作會使用它。",
        detailAlt: "排除 57 行格式變更後，Zed 顯示 pricing.ts 的語法沒有變動。",
        alt: "TypeScript 檔案上方是語法對比，隔離了改動的運算式。",
        link: "請求支援 Difftastic 的 Zed 使用者",
      },
      "zed-open-workspace": {
        task: "在 Zed 中打開 VS Code 工作區",
        workflow:
          "在 Zed 工作執行器中執行 Open workspace，或按 ⌥⇧⌘O。選擇一個 .code-workspace 檔案，在一個視窗打開其本地資料夾。在側欄展開每個專案根目錄，確認 API 和共享函式庫和網頁用戶端都在。",
        alt: "Zed 專案樹中多個本地資料夾在 TypeScript 編輯器旁打開。",
        link: "請求支援 .code-workspace 的 Zed 請求",
      },
      "zen-snooze-tabs": {
        task: "把瀏覽器分頁帶到明天再看",
        workflow:
          "在想再訪的頁面打開 Snooze tabs。選擇 Tomorrow 9 AM 或設定自訂時間。分頁會離開工作區直到到期。若需要提前，在已延期清單中找到該頁面並選擇 Wake now。",
        alt: "旅行文章，帶明天和下週和自訂時間和 Wake now 操作的選擇。",
        link: "一位 Zen 使用者延期分頁的做法",
      },
      "vscode-live-component": {
        intro: "在程式碼行正下方查看 React 元件。拖曳數字，元件就會即時變化。",
        requires:
          "僅支援 Mac。需要 Xcode Command Line Tools、Node.js 22.18 或更新版本、Git 和 12 GB 可用空間。首次安裝約需 5 分鐘。適用於使用 Vite 的 React 專案。",
        task: "調整 JSX 標籤中的值",
        workflow:
          "在信任的 Vite 專案中啟動元件伺服器。將游標移到 JSX 標籤內，選擇「Toggle Live Component」。按住 Command 鍵左右拖曳數字。復原一次就能回到拖曳前的值。",
        beforeAlt: "編輯器中含有數值的 JSX 標籤。",
        alt: "JSX 標籤正下方顯示算繪出的 React 元件。",
      },
      "code-server-vertical-tabs": {
        task: "在垂直分頁清單中找已開啟的編輯器",
        workflow:
          "打開側欄的 Tabs 視圖，在 Filter open tabs 中輸入檔案名稱的一部分，例如 .test。清單中只留下相符的檔案，例如 cart.test.ts 和 tax.test.ts。選擇條目即可切換到該檔案。",
        detailAlt:
          "直向的 Tabs 側邊欄依編輯器窗格將六個檔案分組，orbit.ts 和 planets.ts 並排開啟。",
        alt: "活動檔案旁的垂直清單，已開啟的 TypeScript 檔案篩選後只剩 cart.test.ts 和 tax.test.ts。",
      },
      "excalidraw-export-grid": {
        task: "匯出圖畫時保留格線",
        workflow:
          "開啟 Export image 並勾選 Include grid。對照預覽中的格線檢查圖形，然後另存為 PNG 或 SVG。你也可以直接將 PNG 複製到文件中。背景與深色模式可分別設定。",
        alt: "Excalidraw 匯出預覽中的圓角矩形和橢圓，已啟用格線。",
        link: "為什麼 Excalidraw 使用者希望匯出時保留格線",
      },
    },
    listing: {
      openwhispr: {
        overview:
          "你可以直接在撰寫文字的 App 裡聽寫，也可以將錄音轉成文字。選用本機語音辨識模型，音訊就不會離開電腦。你也可以連接雲端服務。\n\n在搭載 Apple 晶片的 Mac 上，按一下「Get」即可安裝 OpenWhispr。影片展示的是 Linux 版。\n\n我們用 Ribbon 將一段 10.7 秒的錄音轉成文字，匯出的 SRT 字幕只涵蓋前 3 秒。",
        features: {
          "0": "聽寫筆記",
          "1": "匯入音訊檔案",
          "2": "匯出文字和 SRT 字幕",
        },
      },
      meetily: {
        overview:
          "Meetily Community 需要 Apple silicon Mac。當你點擊 Get 時，Desktop 會在從 Zackriya Solutions 下載應用程式 (48.1 MB) 以及從 Hugging Face 下載五個模型檔案 (總計 3.41 GB) 之前先徵求確認。Parakeet 轉錄錄音，Qwen 在你的 Mac 上產生摘要。\n\n對於存放在 Downloads 或 Desktop 中的錄音，請先開啟 Meetily。在 Agent-Native 中選擇「Copy recording to Meetily」，然後將副本匯入 Meetily。\n\n分享筆記前，請對照文字記錄核對姓名和截止日期。圖片展示的是 Linux 版本。",
        features: {
          "0": "轉錄已錄製的會議",
          "1": "搜尋文字記錄",
          "2": "在本機總結通話",
        },
      },
      hex: {
        overview:
          "在執行 macOS 15 或更新版本的 Apple silicon Mac 上口述訊息或草稿。\n\n在我們的 Mac 上，Hex 第一次開啟時自動下載了約 733 MB 的語音模型檔案。該應用程式本身為 49.8 MB，與模型分開下載。模型準備就緒後，你即可離線口述。\n\n示範影片展示的是 Linux 上的 Hex。",
        features: {
          "0": "將口述文字貼到游標處",
          "1": "刪除填充詞",
          "2": "將名稱加入你的詞彙表",
        },
      },
      opendesign: {
        overview: "在本機版 OpenDesign 中檢閱原型，針對個別元素提出問題。",
        features: {
          "0": "檢查程式碼",
          "1": "將留言釘選到元素上",
          "2": "瀏覽設計範本",
        },
      },
      pireel: {
        overview:
          "在時間軸上修剪和排列片段，為第一個影片片段手動加上字幕，並匯出 MP4。此版本不提供雲端 AI 或自動轉錄功能。",
        features: {
          "0": "匯入影片片段",
          "1": "編輯字幕文字",
          "2": "匯出 MP4 檔案",
        },
      },
      presenton: {
        overview:
          "在本機版 Presenton 中手動製作投影片，或使用自行設定的模型產生投影片。",
        features: {
          "0": "編輯投影片文字",
          "1": "變更版面配置",
          "2": "檢閱大綱",
        },
      },
      lightcraft: {
        overview:
          "LightCraft 是免費開源的 Lightroom 替代方案，可用來整理一次拍攝的相片並進行編輯，而不更動原始檔。你可以同時放大兩張相片，或用選用模組「閃爍對比」在兩者之間來回切換，看看哪張更清晰。選好的相片可以儲存為有檔案名稱的 PDF 縮圖目錄，隨時可以列印。\n\n處理 RAW 檔案或 Lightroom Classic 目錄時，請使用獨立版 LightCraft。智慧型收藏集會變成一般相簿，不再自動更新。由於網頁版在匯出大型 RAW 檔案時多次當機，暫時無法取得。",
      },
    },
    modNames: {
      "excalidraw-run-diagram": "播放圖表",
      "drawdb-copy-join": "複製 JOIN",
      "drawdb-find-unindexed-keys": "查找未建索引的鍵",
      "actual-budget-check-balances": "核對餘額",
      "actual-budget-find-repeats": "尋找可能重複的交易",
      "stackedit-paste-table": "貼上表格",
      "stackedit-check-anchors": "檢查錨點",
      "mermaid-rename-node": "預覽重命名",
      "mermaid-number-edges": "為邊編號",
      "plannotator-check-overlaps": "檢查重疊",
      "plannotator-check-anchors": "檢查錨點",
      "open-webui-compare-answers": "比較回答",
      "open-webui-collect-code": "收集程式碼",
      "svgedit-select-matching-paint": "選擇相同填色",
      "svgedit-merge-shades": "合併相近色",
      "graphviz-trace-branch": "追蹤分支",
      "graphviz-shortest-route": "最短路徑",
      "jsoncrack-create-patch": "創建補丁",
      "jsoncrack-find-outliers": "查找異常項",
      "dbeaver-compare-results": "比較結果",
      "figcraft-check-tap-zones": "檢查點按區域",
      "openpencil-preview-breakpoints": "預覽斷點",
      "openslide-speaker-teleprompter": "演講提詞器",
      "hyperframes-zoom-clicks": "點選縮放",
      "pdfcraft-interleave-scans": "交錯合併掃描件",
      "pdfcraft-split-spreads": "拆分跨頁",
      "jspaint-mirror-brush": "鏡像畫筆",
      "jspaint-tile-preview": "平鋪預覽",
      "deckcraft-estimate-pacing": "估算講解時間",
      "vscode-code-move": "觀看程式碼移動",
      "vscode-canvas": "畫布",
      "deckcraft-flag-overflow": "標記溢出",
      "wordcraft-find-repeats": "查找重復段落",
      "wordcraft-check-acronyms": "檢查縮寫",
      "vscode-live-component": "即時元件",
      "vscode-agent-workbench": "代理程式工作區",
      "vscode-pr-map": "提取要求地圖",
      "vscode-peel-stack": "展開堆疊",
      "designcraft-size-cover": "計算封面尺寸",
      "designcraft-weigh-copies": "估算印刷重量",
      "cadcraft-total-paths": "匯總路徑長度",
      "cadcraft-group-circles": "分組圓形",
      "filmcraft-copy-chapters": "複製章節",
      "filmcraft-zoom-clicks": "點選縮放",
      "zed-test-screenshot": "測試下方的截圖",
      "ghostty-tag-agent": "標註代理程式",
      "soundcraft-select-alternates": "隔一個音符選擇一次",
      "soundcraft-strum-chords": "和弦掃弦",
      "materialcraft-find-dead-ends": "查找斷路",
      "materialcraft-trace-impact": "追蹤影響",
      "effectcraft-find-gaps": "查找空缺",
      "effectcraft-find-busy-frames": "查找重疊高峰",
      "notecraft-show-backlinks": "顯示反向連結",
      "notecraft-find-broken-links": "查找失效連結",
      "mailcraft-split-inbox": "分欄收件箱",
      "mailcraft-check-audience": "檢查收件人",
      "figcraft-explode-layers": "圖層分解檢視",
      "vectorcraft-compare-gaps": "比較間距",
      "vectorcraft-flag-fractional-edges": "標記小數像素邊緣",
      "lightcraft-focus-peaking": "對焦峰值",
      "lightcraft-blink-compare": "閃爍對比",
      "solidcraft-check-bed-fit": "檢查列印平台",
      "solidcraft-compare-blanks": "比較毛坯",
      "texturecraft-check-seams": "檢查接縫",
      "texturecraft-budget-maps": "貼圖記憶體預算",
      "photocraft-keep-the-warp": "保持彎曲",
      "photocraft-check-fringes": "檢查雜邊",
      "photocraft-smooth-brush": "平滑畫筆",
      "posthog-rotate-dashboards": "輪播儀錶盤",
      "opendesign-comments": "設計反饋",
      "opendesign-check-tap-targets": "檢查點按區域",
      "presenton-comments": "簡報反饋",
      "presenton-flag-overflow": "標記溢出",
      "pireel-import-captions": "匯入字幕",
      "pireel-correct-all": "查找和替換",
      "musescore-find-parallels": "查找平行五八度",
      "musescore-check-page-turns": "檢查翻頁位置",
      "audacity-detect-plosives": "檢測爆破音",
      "audacity-tame-sibilance": "抑制齒音",
    },
    modSummaries: {
      "excalidraw-run-diagram": "按下播放按鈕，觀察光點沿著圖中的箭頭移動。",
      "mailspring-check-recipients":
        "適用於已安裝 Mailspring 的使用者。寄出前確認是否會回覆所有人，並可改為只回覆寄件者。",
      "mailspring-palette":
        "適用於已安裝 Mailspring 的使用者。輸入操作並套用到選取的郵件。",
      "mailspring-smart-followups":
        "適用於已安裝 Mailspring 的使用者。標示寄出後尚未收到回覆的對話，一鍵延後提醒或撰寫追蹤郵件草稿。",
      "mailspring-split-inbox":
        "適用於已安裝 Mailspring 的使用者。專心查看與他人的往來郵件，將電子報留在獨立的檢視畫面中稍後閱讀。",
      "drawdb-copy-join": "複製兩個表之間最短的 SQL JOIN。",
      "drawdb-find-unindexed-keys": "查找沒有匹配索引的外鍵。",
      "actual-budget-check-balances":
        "匯入前，將 YNAB 完整 JSON 匯出檔案中的帳戶餘額與交易總額進行比較。",
      "actual-budget-find-repeats":
        "按帳戶、收款人、日期和金額找出可能重複的付款和存款。",
      "stackedit-paste-table":
        "將電子錶格中的單元格區域貼上到編輯器中，生成 Markdown 表格。",
      "stackedit-check-anchors":
        "在預覽中右鍵點選標題連結，查找失效連結並跳轉到對應的 Markdown 程式碼。",
      "mermaid-rename-node": "重命名節點 ID 前，查看所有受影響的行。",
      "mermaid-number-edges": "點選流程圖中箭頭旁的編號，跳至對應的程式碼行。",
      "plannotator-check-overlaps":
        "發送反饋前，在涉及相同文字的修改之間跳轉。",
      "plannotator-check-anchors": "從無效連結直接跳到它在 Markdown 中的位置。",
      "open-webui-compare-answers":
        "查看同一問題的兩個回答中哪些詞或行發生了變化。",
      "open-webui-collect-code":
        "將回答中的所有程式碼塊按順序下載為一個 Markdown 檔案。",
      "svgedit-select-matching-paint":
        "選取填色或外框顏色相同且可見、未鎖定的圖形。",
      "svgedit-merge-shades":
        "預覽相近的填色，選擇要合併的色調，所有變更都能一次復原。",
      "graphviz-trace-branch":
        "不必改寫 DOT 原始碼，就能查看從所選節點無法抵達的節點。",
      "graphviz-shortest-route": "查看兩個節點之間經過的邊數最少的路徑。",
      "jsoncrack-create-patch":
        "比較 JSON 的兩個版本，並將變更複製或下載為修補檔。",
      "jsoncrack-find-outliers":
        "右鍵點選陣列即可跳轉到缺少鍵或值類型不一致的物件。按 Escape 鍵清除。",
      "dbeaver-compare-results":
        "依唯一欄位比對兩個 SQL 結果，找出新增、刪除和變更的儲存格。",
      "figcraft-check-tap-zones":
        "找出過小的點按區域，並查看放大後哪些會重疊。",
      "openpencil-preview-breakpoints":
        "並排比較一個自動版面框架在手機、平板和桌面寬度下的效果。",
      "openslide-speaker-teleprompter":
        "閱讀自動滾動的演講者備注，同時查看下一張投影片和已用時間。",
      "hyperframes-zoom-clicks": "使用錄屏的點選日誌放大被點選的控件。",
      "pdfcraft-interleave-scans":
        "將一疊正面掃描頁和一疊倒序背面掃描頁合併為一份頁序正確的 PDF。",
      "pdfcraft-split-spreads":
        "將每張圖像包含兩頁書頁的掃描件按閱讀順序拆分為可單獨閱讀的單頁。",
      "jspaint-mirror-brush": "通過水平或垂直鏡像畫筆，一筆畫出對稱圖形。",
      "jspaint-tile-preview":
        "在繪制中心圖塊的同時，在實時 3x3 網格中預覽無縫圖案。",
      "deckcraft-estimate-pacing":
        "找出備忘稿朗讀時間超過投影片預定時長的頁面。",
      "vscode-code-move": "觀看程式碼移到新檔案的過程，然後查看剩下的部分。",
      "vscode-canvas":
        "在卡片上編輯已開啟的檔案，透過連線查看檔案間的匯入關係。",
      "deckcraft-flag-overflow": "跳轉到自動調整後文字仍超出邊框的文字框。",
      "wordcraft-find-repeats": "在文檔中內容相同的段落之間跳轉。",
      "wordcraft-check-acronyms": "找出在寫明全稱之前就已使用的縮寫。",
      "vscode-live-component":
        "拖曳 React 程式碼中的數字，就能在下方看到元件的變化。",
      "vscode-agent-workbench":
        "在程式碼旁聊天，並在精簡的深色配置中切換到獨立的 Agents 視窗。",
      "vscode-pr-map": "將提取要求中的每個檔案顯示為方塊，並放大查看差異。",
      "vscode-peel-stack":
        "將一組堆疊的提取要求合為一個差異閱讀，再單獨查看其中任何一個。",
      "designcraft-size-cover":
        "計算膠裝書的書脊寬度、折線位置和完整封面尺寸。",
      "designcraft-weigh-copies": "估算單本或整批印刷品的紙張重量。",
      "cadcraft-total-paths":
        "按圖層匯總直線、圓弧、圓和輕量聚合線的長度，用於估算切割成本。圖塊會被略過。",
      "cadcraft-group-circles": "按直徑比較獨立的圓，並按圖層複製圓心坐標。",
      "filmcraft-copy-chapters":
        "將時間線標記預覽為 YouTube 章節並複製時間戳。",
      "filmcraft-zoom-clicks":
        "將錄制的點選轉換為影片片段上可編輯的縮放關鍵幀。",
      "zed-test-screenshot":
        "在 Playwright 測試下方直接查看未通過的截圖，拖曳即可比較。",
      "ghostty-tag-agent":
        "向 @claude 或 @codex 詢問終端機錯誤，還可以繼續要求修改建議的指令。",
      "soundcraft-select-alternates":
        "按音高選中每隔一次的 MIDI 音符，以便調整力度。",
      "soundcraft-strum-chords":
        "一次性將 MIDI 和弦的音符從低到高或從高到低依次錯開。",
      "materialcraft-find-dead-ends": "跳轉到未連接任何材質輸出的分支。",
      "materialcraft-trace-impact":
        "查看從所選節點到受其影響的各個輸出的最短路徑。",
      "effectcraft-find-gaps": "查找工作區域中沒有任何啟用的可視圖層的空缺。",
      "effectcraft-find-busy-frames": "跳至工作區域中可視圖層重疊最多的部分。",
      "notecraft-show-backlinks": "跳至其他頁面中連結到目前頁面的段落。",
      "notecraft-find-broken-links":
        "在筆記本的目前搜尋範圍內，找出指向遺失頁面的連結。",
      "mailcraft-split-inbox":
        "試試 MailCraft 範例收件匣中的 Direct 和 Lists 分頁。在 Mac 上，新增這個模組之前請先結束 MailCraft；它會重新建立應用程式。你可以在瀏覽器版中匯入已儲存的 .eml 和 .mbox 檔案，但無法在此連接即時收件匣。",
      "mailcraft-check-audience":
        "在全部回復時醒目標示顯示自上次回復以來新增的收件人，並同時呈現外部和仿冒地址檢查結果。",
      "figcraft-explode-layers":
        "在 3D 檢視中傾斜畫框，拉開圖層，查看底下的內容。",
      "vectorcraft-compare-gaps":
        "直接在畫布上標出一排選中形狀中那一處不均勻的間距。",
      "vectorcraft-flag-fractional-edges":
        "找出在所選匯出尺寸下邊緣落在像素之間的圖形。",
      "lightcraft-focus-peaking": "醒目標示清晰的邊緣，檢查對焦效果。",
      "lightcraft-blink-compare":
        "在完全相同的平移和縮放下來回切換兩張照片，讓細微的對焦和曝光差異一目瞭然。",
      "solidcraft-check-bed-fit":
        "檢查零件在六種不同方向下能否放進你的 3D 印表機。",
      "solidcraft-compare-blanks":
        "比較用矩形坯料或圓棒加工時需要去除多少材料。",
      "texturecraft-check-seams":
        "找出不吻合的邊緣，避免材質重複時出現明顯接縫。",
      "texturecraft-budget-maps":
        "比較材質在全解析度和半解析度下的預計顯示記憶體用量。",
      "photocraft-keep-the-warp":
        "對智慧型物件使用 Replace Contents 時，保留 4 × 2、2 × 4 或 4 × 4 的變形。",
      "photocraft-check-fringes":
        "找出去背影像周圍的亮邊或暗邊，並在 Select and Mask 中逐一跳到這些位置。",
      "photocraft-smooth-brush": "讓快速畫筆筆觸更圓潤，轉角更少。",
      "posthog-rotate-dashboards":
        "選擇在共用螢幕上輪播哪些儀表板，以及多久切換一次。",
      "opendesign-comments": "在留言中提及 @Claude，無需離開設計即可獲得意見。",
      "opendesign-check-tap-targets": "在當前預覽尺寸下查找過小的按鈕和連結。",
      "presenton-comments": "讓 @Claude 優化單頁投影片。",
      "presenton-flag-overflow": "跳轉到文字被裁切的投影片。",
      "pireel-import-captions": "將 SRT 檔案匯入時間線，生成可編輯的字幕。",
      "pireel-correct-all": "替換每條字幕中重複出現的文字，不改變時間。",
      "musescore-find-parallels":
        "在兩個聲部同時起音且各奏單音的位置，查找平行五度和平行八度。",
      "musescore-check-page-turns": "找出演奏者翻頁時間不足的位置。",
      "audacity-detect-plosives":
        "為語音錄音中的爆破音和砰聲添加標記，方便逐個修復。",
      "audacity-tame-sibilance": "柔化語音錄音中刺耳的 S 和 SH 聲。",

      "excalidraw-code-window":
        "為 Excalidraw 草圖中的程式碼片段加上語法醒目提示。",
      "super-productivity-focus3":
        "在 Today 中為三個任務加上星號，即可收合其餘任務，緊急任務仍會顯示。",
      "squoosh-batch-compression":
        "比較檔案大小，逐一儲存 JPEG 圖片，或將所有圖片打包成一個 ZIP 檔。",
      "opencode-review": "將檔案標示為已檢閱，然後跳至下一處差異。",
      "figcraft-classic-tools":
        "將工具固定在頂端，左側顯示圖層，右側顯示設計選項。",
      "photocraft-history-wipe":
        "拖曳分隔線，比較目前的畫布與釘選在歷史記錄中的版本。",
      "photocraft-clean-cutout":
        "用 Mac 為主體去背。如果動物毛髮占滿畫面，Mac 無法辨識主體，PhotoCraft 就會使用一般去背功能。",
      "pdfcraft-compare-ocr":
        "將掃描版 PDF 的文字與新的 OCR 結果比較，只套用你選擇的修正。",
      "hyperframes-linked-narration": "試聽新錄音，一次替換字幕和對應的音訊。",
      "appflowy-export-markdown":
        "將頁面或空間匯出為 Markdown，保留標題、核取清單、簡單表格和程式碼。",
      "excalidraw-paste-table":
        "一次貼上即可將複製的試算表儲存格變成可編輯的白板表格。",
      "univer-compare-sheets": "準確查看報價單的兩個版本之間有哪些價格變動。",
      "univer-formula-auditor":
        "逐步查看公式，並醒目顯示其輸入以及直接使用其結果的儲存格。",
      "univer-match-names":
        "在兩份清單中將「Acme, Inc.」與「ACME Incorporated」配對，並將不明確的比對留待檢視。",
      "univer-split-rows":
        "將逗號分隔的賓客名單拆成每人一列，並在每列填入活動詳情。",
      "univer-unpivot-columns":
        "將按月排列的欄轉換為日期和銷售額的列，同時保留每位客戶的名稱。",
      "excalidraw-tidy-diagram":
        "將雜亂的流程圖整理成清晰的一列列，同時保持箭頭相連。",
      "excalidraw-slides": "使用方向鍵在畫框之間移動，按 Esc 返回畫布。",
      "appflowy-assistant": "詢問頁面中已選文字的相關問題。",
      "excalidraw-agent-mentions":
        "在圖表留言中提及 @Claude 或 @ChatGPT，詢問缺少哪些步驟。",
      "excalidraw-export-grid": "匯出 PNG 或 SVG 時，保留繪圖背後的格線。",
      "excalidraw-highlight-words":
        "只把截止日期標成黃色，不必將段落拆成多個文字方塊。",
      "excalidraw-insert-equation":
        "輸入 LaTeX 分數，即可得到可在白板上重新開啟並編輯的清晰公式。",
      "rustyfiles-compare-folders":
        "透過選單列找出兩個資料夾中缺少和已變更的檔案。",
      "univer-agent-mentions":
        "在儲存格留言中標記 @Claude 或 @ChatGPT，並在同一討論串中回覆。",
      "appflowy-agent-mentions":
        "在留言中就筆記或已選文字向 @Claude 或 @ChatGPT 提問。",
      "excalidraw-select-branch":
        "整體拖曳流程圖的一個分支，不會移動與其他分支共用的圖形。",
      "gridcraft-compare-sheets":
        "醒目標示兩張工作表之間變更、新增和刪除的值。",
      "gridcraft-unpivot-columns":
        "將月份欄轉換為新工作表中的列，並保持原表不變。",
      "hyperframes-copy-chapters": "複製章節標題和時間戳記，用於影片說明。",
      "memos-carry-unfinished": "只用備忘錄中未勾選的任務建立一份關聯草稿。",
      "memos-split-headings": "檢視每個 Markdown 標題，並為其建立關聯備忘錄。",
      "univer-highlight-duplicates":
        "找出重複的值或列，並將清理後的資料複製到新工作表。",
      "univer-quick-pivot":
        "選擇如何依地區和月份將銷售額分組，然後將總計放入新工作表。",
      "posthog-pin-baseline":
        "釘選已載入的數字卡片的數值，並查看重新整理儀表板後有哪些變化。",
      "univer-keep-latest": "保留每個 ID 的最新列，並儲存較舊的列以供參考。",
      "design-check-tap-zones": "醒目標示過小或重疊的觸控目標。",
      "design-stress-text": "在不改變設計的情況下將標籤加長 35%。",
      "figcraft-simulate-colorblindness":
        "無需更改顏色，即可查看設計在四種色盲類型下的效果。",
      "openpencil-merge-shades":
        "將圖示集中相似的填滿和描邊統一為每組中最常見的色調。",
      "openpencil-simulate-colorblindness":
        "預覽色覺不同的人可能看到的設計效果。",
      "openslide-print-handouts":
        "在每個 PDF 頁面上放置三張投影片，旁邊留出有橫線的筆記區。",
      "pdfcraft-find-duplicates":
        "找出合併後的 PDF 中重複的頁面，選擇要保留的副本。",
      "photocraft-layer-names": "取代所選圖層名稱中的文字，不改變畫面。",
      "openpencil-copy-all-text": "複製畫框或多個圖層的文字以便翻譯。",
      "pdfcraft-find-blanks":
        "查看雙面掃描中可能為空白的頁面，僅刪除你選取的頁面。",
      "figcraft-original-tabs": "為每個設計檔案開啟獨立的分頁。",
      "figcraft-agent-mentions": "在設計留言中標記 Claude 或 Codex。",
      "chrome-devtools-responsive-bar":
        "找出導致本機頁面超出檢視區邊緣的元素。",
      "figcraft-compare-gaps": "找出一排卡片中那一處不均勻的間距。",
      "figcraft-export-presets":
        "為圖層或框架一次加入 1x、2x 和 3x 的 PNG 匯出。",
      "figcraft-merge-shades": "合併選取範圍內相近的填色，保留刻意設定的色差。",
      "figcraft-stress-test-text":
        "將標籤加長 35%，查看設計翻譯後哪些按鈕會變形。",
      "figcraft-swatch-pinning":
        "將喜愛的顏色樣本釘選在選色器中，並在其他檔案中重複使用。",
      "openpencil-agent-mentions":
        "在設計留言中標記 @Claude 或 @ChatGPT，請它編輯文字或版面。",
      "openpencil-remap-fonts": "更換字型，並為缺少的字重選擇替代。",
      "openpencil-spacing-guides":
        "在搬動任何元素前，以像素為單位測量圖形之間的間距。",
      "openpencil-stress-test-text":
        "在畫框的副本上預覽更長且帶重音符號的標籤，在翻譯前發現被截斷的文字。",
      "openslide-agent-mentions":
        "在投影片留言中標記 @Claude 或 @ChatGPT，取得關於所選文字或區域的建議。",
      "openslide-loop-slides":
        "讓產品示範在攤位螢幕上循環播放，開場投影片只播放一次。",
      "openslide-skip-slides":
        "講一場精簡版的演講，不必從簡報中刪除技術投影片。",
      "openslide-speaker-notes": "為每張投影片設定時限，在排練中查看哪些超時。",
      "pdfcraft-agent-mentions":
        "在 PDF 留言中向 @Claude 或 @ChatGPT 詢問某個條款。",
      "storybook-story-jump":
        "從頂端列選擇任意 story，在本機 Storybook 中開啟。",
      "storybook-viewport-bar":
        "檢查 story 在手機、平板和全寬螢幕上是否都能放下。",
      "comfyui-compare-workflows":
        "開啟 Workflow，與另一個 JSON 檔案比較種子、步數、取樣器和連線。",
      "comfyui-trace-inputs":
        "在節點上按右鍵，即可選取為其提供輸入的所有內容。按 Esc 清除選取。",
      "openpencil-export-sets":
        "將每個所選圖層匯出為 SVG 和三種尺寸的 PNG，打包成一個 ZIP。",
      "clips-copy-chapters":
        "預覽編輯後的章節，並將其複製為 YouTube 時間戳記。",
      "clips-loop-selection": "重複播放所選的逐字稿段落，直到你按下 Escape。",
      "opendaw-strip-silence":
        "剪掉人聲錄音之間的無聲部分，同時讓每個樂句保持在節拍上。",
      "photocraft-separate-texture": "將照片圖層拆分為紋理和色調，分別修飾。",
      "super-productivity-freshstart":
        "一起重新安排逾期任務，不會更動它們的截止日期。",
      "photocraft-darkroom": "深色工作區搭配浮動面板，讓照片擁有更大空間。",
      "photocraft-agent-mentions":
        "向 @Claude 或 @Codex 詢問某個圖層，並在它的留言串中收到回覆。",
      "brave-ask-my-tabs":
        "將選取的分頁彙整成一個問題，分享前先檢查來源與用語。",
      "compositor-compare-edits":
        "透過選單列比較兩個已儲存的專案或圖片，拖曳分隔線即可對照檢視。",
      "helio-arpeggio-patterns": "在選取的和弦上試用五種琶音模式。",
      "helio-custom-scale":
        "新增可編輯的藍調音階。如果你還沒新增過自訂音階，可以使用它。",
      "opendaw-select-alternates":
        "每兩個、三個或四個音符選取一個，然後一起編輯。",
      "squoosh-choose-background":
        "匯出 JPEG 前，將透明標誌放在與品牌完全一致的顏色上。",
      "squoosh-crop-freely":
        "拖曳裁剪框圍住要保留的部分，並用這張裁剪後的圖片比較兩種編碼器。",
      "squoosh-limit-size":
        "自動調整 JPEG、WebP 或 AVIF 的品質，使檔案不超過大小限制。",
      "squoosh-presets": "為網頁圖片、頭像或社群貼文選擇配方，然後微調品質。",
      "zen-agent-split-view":
        "在 Zen 的側邊欄中，將 Agent-Native 開啟在目前頁面旁邊。",
      "zen-ask-my-tabs": "選擇要詢問的分頁，並檢查將與助理分享的內容。",
      "zen-link-scrolling": "在分割檢視中一起捲動同一份文件的兩個版本。",
      "zen-snooze-tabs": "先收起研究分頁，明早再讓它在所屬工作區中重新開啟。",
      "zen-tab-cleanup": "一次關閉重複與閒置分頁，之後再還原。",
      "zen-website-redesign": "為某個網站儲存字型大小與對比度設定。",
      "immich-selection-focus": "選照片時調暗未選取的縮圖。",
      "immich-thumbnail-privacy": "在滑鼠停留或鍵盤聚焦時顯示每張照片。",
      "syncthing-sync-help": "檢視一份省略資料夾名稱、路徑與裝置 ID 的報告。",
      "super-productivity-quick-capture":
        "在一行輸入任務、日期、#project 與時長。按 Enter 儲存。",
      "syncthing-test-ignores":
        "將相對路徑貼到 Ignore Patterns，在儲存前查看第一條相符規則。",
      "immich-compare-details": "同時縮放和平移兩張照片，並排比較同一位置。",
      "immich-rank-sharpness":
        "決定保留哪張前，先看哪張近乎重複的照片細節最清晰。",
      "dbeaver-copy-mermaid": "將可編輯的資料庫關係圖直接貼到 README 中。",
      "ghostty-toggle-tabs":
        "即使中間隔著其他六個分頁，也能直接在記錄和 shell 之間切換。",
      "zed-compare-syntax":
        "在滿是格式編輯的檔案中，一眼看出被修改的那一個運算式。",
      "zed-open-workspace":
        "開啟 VS Code 工作區檔案，即可看到所有本機專案資料夾一起出現在 Zed 中。",
      "code-server-vertical-tabs":
        "在垂直側邊欄中依編輯器群組搜尋已開啟的檔案。",
      "mail-priority-inbox": "先顯示重要的對話。",
      "calendar-conflict-preview":
        "查看哪些行程重疊，並在儲存前試試最多兩個其他時間。",
      "mail-split-pane": "左側保留收件匣，右側閱讀所選對話。",
      inbox: "查看哪些聊天需要回答、審閱計畫或核准。",
      "calendar-focus-blocks": "選擇需要專注多久，然後在行事曆中找到空檔。",
      "mail-compose-dock": "一邊瀏覽收件匣，一邊撰寫草稿。",
      "mail-unanswered-questions": "發現草稿尚未回答的問題。",
      "calendar-meeting-briefs": "根據行程準備一份私人摘要。",
      "dbeaver-assistant": "針對選取的 SQL 提問，不必執行。",
      "last-project":
        "按 ⌘N 在目前或最近的專案中開始聊天。若沒有可用專案，請選擇一個。",
      "codeedit-review-changes":
        "從選單列逐項檢視程式碼變更，並標記已檢查的項目。",
      "ghostty-assistant-handoff":
        "按 Cmd+Shift+A 複製終端機歷史記錄檔案的路徑，或按 Cmd+Option+A 只儲存目前畫面並複製路徑。",
      "ghostty-fix-this-error":
        "選取一個錯誤並按 ⇧⌘I，向 Agent-Native 詢問如何修正。",
      "ghostty-natural-language-terminal":
        "按 ⌘I 描述你的需求，並請 Agent-Native 給出一條 shell 指令。",
      "lapce-review-changes":
        "從選單列逐項檢視程式碼變更，並標記已檢查的項目。",
      "openclaw-prompt-preflight": "傳送提示詞前，先查看其中危險指令的警告。",
      "openclaw-session-brief-export":
        "將你的第一個請求和最新訊息的摘錄複製為可編輯的交接內容。",
      "opencode-diff-bookmarks":
        "釘選 diff 區塊以便稍後查看，並追蹤整個工作區中已檢閱的檔案。",
      "zed-agent-tasks":
        "將選取的程式碼連同檔案名稱和行號一起儲存，方便向助理提問。",
      "code-server-ask-selection":
        "複製選取的程式碼及其檔案名稱，用於聊天提問。",
      "code-server-modern-workbench":
        "將工具列移到側邊欄上方，並按 Cmd+K 向代理詢問選取的程式碼。",
      "dbeaver-query-studio":
        "工具列更小、列更緊湊且有條紋，能查看更多 SQL 和結果。",
      "zed-cursor-mode":
        "使用 Cursor 的淺色和深色主題，以及熟悉的 VS Code 和 Cursor 快捷鍵。",
      "code-server-route-comments":
        "將 // @Claude 或 // @ChatGPT 審查備註轉換為有針對性的編輯，並在套用前檢查。",
    },
    modImages: {
      figcraft: {
        before: "所選圖層下方的浮動工具列",
        after: "選取相同圖層，工具列固定在頂端",
      },
      pdfcraft: {
        before: "保留原始發票號碼",
        after: "已選取以修正後的總額取代",
      },
      hyperframes: {
        before: "準備好與原字幕比對的新錄音",
        after: "更新後的字幕和錄音，以及復原按鈕",
      },
    },
    freeAlternative: "{{product}} 的免費開放原始碼替代方案",
    installCount_one: "{{formatted}}次安裝",
    installCount_other: "{{formatted}}次安裝",
    terminalInstall: "從終端機安裝",
    getPaused: "我們正在修正 RAW 相片造成的當機問題，暫時無法取得。",
    getPausedSaving: "我們正在修正 Mac 版應用的儲存問題，暫時無法取得。",
    excalidrawIntro:
      "在共用白板上繪製流程圖。加入 Tidy diagram 來對齊相連的圖形，或將試算表中的儲存格貼上為可編輯的表格。",
    otherAlternatives: "{{product}} 的其他替代方案",
    openpencilIntro:
      "開啟 .fig 檔案，在本機編輯圖層。在 Agent-Native 中為 OpenPencil 加入模組，即可重新對應字型或查看圖層間距。",
    figcraftIntro:
      "將設計好的畫面串連成可點選的原型。在 Agent-Native 中為 FigCraft 加入模組，即可標示過小的觸控區域，或測試較長的標籤能否完整顯示。",
    photocraftIntro:
      "使用圖層和遮色片編輯相片。透過 Agent-Native 為 PhotoCraft 加入可拖曳的分隔線，拖曳分隔線就能比對編輯後的相片和先前的版本。",
    modDetail: {
      modRequest: "可以對代理程式說：「幫我在 {{app}} 加入 {{mod}} 模組。」",
      customizeQuestion: "我可以自訂這個應用程式嗎？",
      about: "關於 {{app}}",
      more: "更多 {{app}} 模組",
      alternativeInfo:
        "{{app}} 是 {{product}} 的開放原始碼替代方案。你可以免費下載，並透過 Agent-Native 自訂功能。",
      appInfo: "免費下載 {{app}}，並透過 Agent-Native 自訂功能。",
      unavailable: "「{{name}}」目前無法安裝。",
      spedUp: "錄影已加速。",
      get: "在 Agent-Native 中取得",
      selectMod: "在 {{app}} 頁面的模組清單中選取「{{name}}」。",
      before: "修改前",
      after: "修改後",
      figcraft:
        "在「View → Panels」中選擇「Classic UI」。在左側選取圖層，再到右側調整填色。從同一個選單切回原本的介面時，畫布上的所有元素都會留在原位。 如果工具列顯示為精簡模式，請加寬編輯器。",
      pdfcraft:
        "在 OCR Verify 中比較內嵌文字和新掃描結果。保留發票號碼，選取修正後的總額，然後套用變更。",
      hyperframes:
        "在「Narration」中選取一則字幕，編輯該行文字，再選擇一段錄音。試聽兩段錄音，確認新錄音能在下一個提示點前播完。套用變更即可同時更新文字和音訊。",
      host: "{{app}} 的模組",
    },
    community: {
      all: "全部",
      official: "官方",
      community: "社群",
      originLabel: "來源",
      shelf: "社群模組",
      appsShelf: "社群應用程式",
      byCreator: "作者 {{creator}}",
      revision: "版本 {{revision}}",
      basicPassedDetail: "已通過基本檢查",
      basicFailed: "基本檢查未通過",
      basicPending: "基本檢查待處理",
      basicNotRun: "基本檢查未執行",
      aiPassed: "AI 未在程式碼中發現明顯的安全問題。",
      aiFailed: "Agent-Native AI 掃描發現問題",
      aiPending: "Agent-Native AI 掃描待處理",
      securityChecks: "安全性檢查",
      loadingChanges: "正在載入變更…",
      changesError: "無法載入變更。",
      viewChanges: "檢視程式碼變更",
      howChecksBody:
        "檢查可能會漏掉有害程式碼。模組可使用與應用程式相同的檔案、帳號和工具。移除模組無法復原已執行的操作。",
      t3Access: "此模組可以存取你在 T3 Code 中的聊天、檔案和代理程式工具。",
      accessTitle: "此程式碼能做什麼？",
      accessDescription:
        "社群程式碼可以變更應用程式的任何部分。它可能會讀取你的檔案、執行命令或透過網際網路傳送資料。",
      hostWarning: "僅在信任 {{creator}} 時安裝。這段程式碼未經獨立審查。",
      hostWarningAccess: "此模組可在 {{app}} 中使用{{access}}。",
      loading: "正在載入社群模組…",
      appsLoading: "正在載入社群應用程式…",
      loadError: "社群模組目前無法載入。官方模組仍可正常使用。",
      loadErrorTitle: "社群模組無法載入",
      empty: "目前沒有已上架的社群模組。",
      appsLoadErrorTitle: "社群應用程式無法載入",
      appsLoadError: "社群應用程式目前無法載入。官方應用程式仍可正常使用。",
      appsEmpty: "目前沒有已上架的社群應用程式。",
      retry: "重試",
      share: "複製連結",
      copied: "連結已複製",
      copyFailed: "請從網址列複製連結。",
      inspect: "在終端機中檢查",
      homepage: "作者主頁",
      source: "在 GitHub 上檢視原始碼",
    },
    report: {
      button: "檢舉",
      title: "檢舉此模組",
      appTitle: "檢舉此應用程式",
      body: "請說明使用 {{name}} 時遇到的問題。",
      reasonLabel: "有何問題？",
      reasonPlaceholder: "描述此版本的問題。",
      reasonHint: "請勿填寫密碼或私人資訊。",
      send: "送出檢舉",
      sending: "正在送出…",
      cancel: "取消",
      done: "完成",
      sentTitle: "感謝檢舉",
      sentBody:
        "我們會審核此版本。檢舉不會變更你已安裝的副本；若不想保留，請在 Agent-Native 中移除該模組。",
      appSentBody:
        "我們會查看這份檢舉。已安裝的副本會保留在你的電腦上，直到你將其移除。",
      error: "檢舉送出失敗。你輸入的內容還在；請稍後再試。",
      limit: "目前檢舉較多。你輸入的內容還在；請稍後再試。",
    },
    storeName: "應用程式與模組",
    discover: "探索",
    openInApp: "在應用程式中開啟",
    openInAgentNative: "在 Agent-Native 中開啟",
    seeAllMods: "查看所有模組",
    trademarkNotice:
      "所有商標均屬其各自所有者所有。收錄並不表示存在關聯或獲得認可。",
    seeAll: "查看全部",
    featured: "精選應用程式",
    creative: "創作工具",
    communication: "溝通協作",
    data: "資料與圖表",
    media: "音訊與影片",
    popularMods: "熱門模組",
    searchMods: "搜尋模組",
    viewDetails: "查看",
    linuxOnly: "僅限 Linux",
    overview: "概覽",
    sort: "排序方式",
    category: "分類",
    stars: "GitHub 星號",
    name: "名稱",
    productivity: "生產力",
    documents: "文件和筆記",
    utilities: "瀏覽器與公用程式",
    develop: "開發工具",
    modsShelf: "免費模組",
    title: "適應每個人的應用程式。",
    tagline:
      "免費應用程式，其中的開源應用程式可以打造成你自己的樣子。告訴你的 AI 代理要改什麼，或安裝社群模組。可搭配你現有的 Claude 或 ChatGPT 方案。",
    demo: "安裝兩個 FigCraft 模組，再請 Claude 加入只編輯文字的工具。",
    appsPageTitle: "免費應用程式，大多數開源",
    browseAll: "瀏覽所有應用程式",
    mods: "免費模組",
    framework:
      "透過 Agent-Native 框架，讓人與代理共用工具和資料，一起自訂應用程式。",
    download: "下載 macOS 版",
    apps: "應用程式",
    reviewHeading: "{{app}} 評測",
    reviews: "評測",
    intro:
      "搜尋你目前使用的應用程式，找出免費替代方案。大多數是開放原始碼軟體，許多還能透過模組新增功能。",
    search: "搜尋應用程式",
    results: "結果",
    more: "更多應用程式",
    clear: "清除搜尋",
    make: "用框架建置應用程式",
    templates: "從可執行的範本開始",
    begin: "快速入門",
    all: "所有應用程式",
    get: "下載 Agent-Native",
    source: "檢視原始碼",
    builtWith: "以 Agent-Native 打造",
    explore: "探索更多",
    open: "開啟 {{app}}",
    desktop: "桌面預覽版",
    web: "網頁應用程式",
    project: "原始碼專案",
    view: "查看應用程式",
    sidebarMod: "釘選聊天，一眼看見回覆。",
    pickerMod: "指出要讓代理程式修改的頁面元素。",
    cornersMod: "減少按鈕和輸入欄的圓角。",
    scrollMod: "讓捲軸更容易拖曳。",
    craftTagline: "{{product}} 的開放原始碼替代方案",
    summaries: {
      openwhispr: "在電腦上聽寫或將錄音轉成文字。",
      meetily: "將會議錄音轉換為文字記錄和摘要。",
      hex: "使用 Hex 將語音離線轉換為文字。",
      opendesign: "在原型的特定部分標註意見。",
      pireel: "修剪片段、加上字幕並匯出 MP4。",
      presenton: "手動草擬投影片，或使用你選擇的 AI 模型。",

      audacity: "清理並剪輯 Podcast、訪談和旁白。",
      "chrome-devtools": "在 Chromium 中檢查本機網頁。",
      codeedit: "使用 Swift 原生編輯器編輯專案。",
      compositor: "在 Mac 上製作海報，並用圖層編輯相片。",
      helio: "在同一個音符網格上編寫旋律與和弦。",
      immich: "在 Linux x64 上於本機整理相片和影片。",
      lapce: "在以 Rust 撰寫的快速編輯器中編輯程式碼。",
      musescore: "編寫樂譜、試聽效果，並列印每份分譜。",
      opendaw: "用內建樂器製作節拍和歌曲。",
      rustyfiles: "一款以 Rust 撰寫的快速檔案管理員。",
      storybook: "在本機 Storybook 中預覽和調整元件。",
      appflowy: "用筆記和資料庫規劃專案。",
      dbeaver: "瀏覽資料表、執行 SQL，並在資料庫之間搬移資料。",
      posthog: "瀏覽 PostHog 專案的儀表板。",
      plannotator: "註解計畫並審查變更。",
      hyperframes: "將網頁變成可更新、可重複使用的影片。",
      clips: "錄製螢幕並分享教學。",
      design: "將提示詞變成可運作的 HTML 原型。",
      mail: "在原有的 Gmail 收件匣中閱讀及回覆郵件。",
      calendar: "與現有的 Google 日曆同步。",
      "super-productivity": "離線規劃任務並記錄時間，無須帳號。",
      readest: "閱讀電子書、標記段落並做筆記。",
      marimo: "在響應式 Python 筆記本中探索資料。",
      drawdb: "設計資料庫表格並產生 SQL。",
      figcraft: "設計介面和互動原型。",
      photocraft: "編輯相片、遮色片和 PSD 圖層。",
      vectorcraft: "繪製標誌和圖示，或將相片描摹成圖形。",
      filmcraft: "剪輯影片、混音並加上字幕。",
      lightcraft: "比較相片、挑選滿意的作品，並調整光線和色彩。",
      pdfcraft: "合併 PDF、旋轉頁面並刪除不需要的頁面。",
      effectcraft: "製作標題動畫，並用圖層疊加視覺特效。",
      designcraft: "為書籍、雜誌和報告排版。",
      wordcraft: "撰寫報告並編輯 Word 文件。",
      soundcraft: "將人聲和音樂混音，製作成完整的節目。",
      deckcraft: "編輯 PowerPoint 投影片並排練演講。",
      cadcraft: "繪製 2D 圖面，並為 DXF 檔案加上精確尺寸。",
      gridcraft: "用試算表編列預算，並將銷售資料製成圖表。",
      texturecraft: "在 3D 模型上繪製紋理。",
      materialcraft: "用模組為 3D 模型製作可重複拼接的紋理。",
      solidcraft: "根據標註尺寸的草圖設計 3D 列印零件。",
      notecraft: "記筆記，畫草圖。頁面會保留在應用程式內。",
      mailcraft:
        "試用範例郵件，或匯入已儲存的 .eml 和 .mbox 檔案。在 Mac 上，Get 會建立 Mac 版。",
      artcraft: "用 AI 產生圖片和影片。",
      anicraft: "製作二維向量動畫。",
      fontcraft: "比較和管理字型。",
      loopcraft: "編排節拍和歌曲。",
      stencilcraft: "設計切割範本。",
      opencode: "用你選擇的 AI 模型撰寫與編輯程式碼。",
      t3: "管理程式設計代理和專案。",
      excalidraw: "在白板上繪製手繪風格的圖表。",
      mermaid: "將文字轉換成流程圖和循序圖。",
      squoosh: "壓縮圖片並比較畫質。",
      jsoncrack: "以互動圖形式檢視 JSON。",
      "actual-budget": "規劃每月預算，資料只留在你的電腦上。",
      stackedit: "撰寫 Markdown 並即時預覽。",
      svgedit: "繪製圖示並編輯 SVG。",
      jspaint: "用經典的小畫家工具畫草圖和像素畫。",
      graphviz: "將 DOT 文字變成隨輸入即時更新的圖表。",
      memos: "隨手記筆記，並依標籤尋找。",
      "open-webui": "與你自己電腦上或所連接供應商的 AI 模型聊天。",
      zen: "以 Firefox 為基礎的瀏覽器，具備工作區與分割檢視。",
      syncthing: "私密地讓資料夾與其他裝置保持同步。",
      openslide: "製作並放映寬螢幕投影片。",
      brave: "封鎖廣告與追蹤器，瀏覽更快、更私密。",
      univer: "在 Mac 上排序清單並計算總和。",
      mailspring: "在一個快速的收件匣中閱讀多個帳號的郵件。",
      "code-server": "在瀏覽器中執行的開放原始碼 VS Code。",
      zed: "一款高效能的開源程式碼編輯器。",
      ghostty: "一款快速、支援 GPU 加速且具原生介面的終端機。",
      openclaw: "在你自己電腦上使用的開源 AI 助理。",
      markmap: "將 Markdown 大綱轉換為互動式心智圖。",
      worldmonitor: "在一張即時地圖上追蹤全球新聞與事件。",
      openpencil: "開啟 Figma 檔案並編輯本機副本。",
      sculta: "建立 3D 零件模型並匯出 GLB、STL 或 STEP。",
      comfyui: "儲存並重複使用產生 AI 影像的步驟。",
      pixelorama: "繪製像素畫，並逐格製作精靈動畫。",
      opencut: "在時間軸上剪輯影片，檔案保留在你的裝置上。",
    },
  },
  siteContent: {
    articlesMetaTitle: "AI 代理程式實用指南",
    articlesPage: "第 {{page}} 頁",
    recipeWhen: "何時使用",
    howOften: "使用頻率",
    filterRole: "角色",
    filterAll: "全部",
    filterEngineering: "工程",
    filterProduct: "產品",
    filterDesign: "設計",
    filterMarketing: "行銷",
    filterRevops: "RevOps",
    filterSales: "銷售",
    filterFounders: "創辦人",
    filterFinance: "財務",
    filterEmpty: "沒有符合這些篩選條件的使用情境。",
    filterClear: "清除篩選",
    browseArticles: "也可以瀏覽{{articles}}，尋找範本和操作指南。",
    articlesLink: "文章",
    whatYouUse: "你使用的工具",
    usedFor: "用途",
    whereItBreaks: "不足之處",
    updatedDate: "更新於 {{date}}",
    publishedDate: "發佈於 {{date}}",
    useCases: "使用情境",
    useCasesDescription: "依應用程式分類的重複工作頁面",
    useCasesTitle: "使用 Agent-Native 應用程式和你的 AI 代理完成日常重複工作",
    useCasesIntro:
      "選擇你反覆執行的工作，或瀏覽{{articles}}，尋找範本和操作指南。",
    articles: "文章",
    articlesIntro: "借助 AI 代理完成重複性工作的指南與說明。",
    articleCount_other: "{{count}} 篇文章",
    copyPage: "複製頁面",
    enlargeImage: "放大圖片",
    closeImage: "關閉圖片",
    copyPrompt: "複製提示詞",
    promptHint: "將提示詞貼到 {{app}} 的輸入框中。",
    copyLink: "複製連結",
    copied: "已複製",
    copyFailed: "無法複製，請再試一次。",
    breadcrumb: "麵包屑導覽",
    readTime_other: "閱讀需 {{count}} 分鐘",
    partOf: "所屬情境：",
    moreArticles: "更多 {{category}} 文章",
    genericMore: "更多文章",
    showMore: "顯示更多文章",
    topics: {
      clips: "AI 代理可使用的螢幕錄製、會議和聽寫",
      design: "與 AI 代理一起建立互動式原型",
      slides: "與 AI 代理一起製作符合品牌風格的簡報",
      plans: "為 AI 程式碼代理提供視覺化計畫和回顧",
      analytics: "用自然語言提問，查看圖表和儀表板",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "無法確認 AI 是否已就緒。",
    },
    common: { retry: "重試" },
  },
  language: {
    label: "語言",
    system: "系統",
    systemDescription: "使用瀏覽器語言",
    suggestionTitle: "要用{{language}}閱讀此頁面嗎？",
    suggestionDescription: "你的瀏覽器語言是{{language}}。",
    suggestionSwitch: "切換到{{language}}",
    suggestionKeepEnglish: "保留英文",
  },
  header: {
    docs: "檔案",
    templates: "應用程式",
    download: "下載",
    skills: "技能",
    searchAria: "搜尋檔案",
    searchPlaceholder: "搜尋檔案...",
    askAssistant: "詢問 AI",
    toggleNavigation: "切換導覽選單",
    copyLogoSvg: "複製標誌 SVG",
    copyWordmark: "複製文字標誌",
    brandAssets: "品牌資源",
    tryNow: "立即試用",
  },
  footer: {
    download: "下載",
    pricing: "定價",
    brand: "品牌",
    privacy: "隱私",
    terms: "條款",
  },
  feedback: {
    gradeRule:
      "至少有 3 則親身使用心得才評分。3 至 9 則屬於小樣本。少於 3 則時，使用者意見不計入總分。",
    fileRule:
      "我們使用他人發布的檔案。若找不到該格式的公開專案，我們會在原始應用程式中自行建立十個專案並註明。",
    smallSample: "小樣本",
    noPublic: "尚無公開評論",
    onlyOne: "目前僅有 1 則公開評論",
    onlyTwo: "目前僅有 2 則公開評論",
    label: "意見回饋",
    placeholder: "告訴我們怎樣能讓這些檔案更好。",
    title: "使用者對以下應用程式的看法： {{name}}",
    from: "來源： {{sources}}",
    sourcesMethod: "方法與來源",
    evidence: "閱讀回饋報告",
    love: "使用者喜愛之處",
    miss: "使用者覺得缺少之處",
    barPositive: "正面",
    barMixed: "正面與負面混合",
    barNegative: "負面",
    countedOne:
      "只有 1 則親身使用心得。至少需要 {{reportsNeeded}} 則才能評分。",
    countedMany:
      "共有 {{count}} 則親身使用心得。至少需要 {{reportsNeeded}} 則才能評分。",
    reportsCount: "{{total}} 則使用心得",
    reportsCountOne: "{{total}} 則使用心得",
    twoRecent: "我們只找到兩則近期的親身使用心得，不足以評分。",
    mobileReports:
      "這 {{total}} 則心得中有 {{mobile}} 則來自 iPhone 和 iPad 版使用者。",
    newerOnComputer:
      "關於 iPhone 和 iPad 的回饋是較早收集的。新增的回饋大多是在電腦或網頁上使用的心得。",
    macLaunch: "兩則負面回饋都來自在 Mac 上打不開它的使用者（macOS Sequoia）。",
    alternativeToSince2023: "它在 AlternativeTo 上的回饋來自 2023 年及之後。",
    ownVideo: "根據我們自己影片下的留言統計。",
    trackerVerdicts:
      "這些回饋大多來自專案自己的 GitHub 問題追蹤器，人們去那裡通常是因為遇到了問題。沒有整體評價的當機和錯誤回報不計入。",
    trackerEarly:
      "這些回饋大多來自專案自己的 GitHub 問題追蹤器，人們去那裡通常是因為遇到了問題。沒有整體評價的當機和錯誤回報不計入。這些回饋針對早期版本（主要是 0.1 到 0.4），時間為 2026 年 11 月和 12 月。",
    noneFound: "我們沒有找到可供評分的親身使用心得。",
    designSearch:
      "我們沒有找到 Agent-Native 團隊以外的使用者近期分享的親身使用心得。",
    noReports: "此樣本中沒有計入任何使用者貼文。",
    fewReports: "需要 {{reportsNeeded}} 則使用者貼文才能給予評分。",
  },
  demoVideo: {
    visualPlanningAria: "Agent-Native 視覺化規劃示範",
  },
  docBlocks: {
    blockLabel: "{{alias}} 區塊",
    unknownBlockType: "未知區塊型別",
  },
  theme: {
    light: "淺色",
    dark: "深色",
    toggle: "切換主題",
    label: "主題：{{theme}}",
  },
  docs: {
    app: "應用程式",
    navigateAria: "瀏覽檔案",
    pages: "頁面",
    onThisPage: "本頁面內容",
    copyMarkdown: "將文件複製為 Markdown",
    copiedMarkdown: "已複製 Markdown",
    copyMarkdownError: "無法複製 Markdown",
    previous: "上一頁面",
    next: "下一頁面",
    draftLabel: "草稿",
    draftDescription: "此頁面仍在製作中。內容在發布前可能不完整或有所變動。",
    translationLabel: "機器翻譯",
    translationDescription: "此頁面為自動翻譯，內容可能不完全準確。",
    translationViewOriginal: "查看英文原文",
  },
  search: {
    dialogLabel: "搜尋",
    placeholder: "搜尋…",
    empty: "搜尋應用程式、模組和文件",
    loading: "正在搜尋文件…",
    toggleChatSidebar: "切換聊天側邊欄",
    loadError: "搜尋無法載入。請再試一次。",
    retry: "再試一次",
    noResults: "未找到“{{query}}”的結果",
    browseAllDocs: "瀏覽全部檔案",
    navigate: "導覽",
    open: "開啟",
    close: "關閉",
  },
  agent: {
    emptyState: "向我詢問任何有關 Agent-Native 的問題",
    suggestionGettingStarted: "如何開始使用 Agent-Native？",
    suggestionActions: "actions 如何工作？",
    suggestionPolling: "解釋輪詢同步模型",
    suggestionDeploy: "如何部署到正式環境環境？",
  },
  errors: {
    loadingLatest: "正在載入最新版本...",
    notFoundTitle: "頁面未找到",
    notFoundBody: "你要尋找的頁面不存在或已移動。",
    goHome: "返回首頁",
    readDocs: "閱讀檔案",
    genericTitle: "出現問題",
    genericBody: "發生了意外錯誤。",
    sendFeedback: "傳送意見回饋",
    feedbackPlaceholder: "描述此 Docs 錯誤出現前發生了什麼。",
    openGitHubIssue: "開啟 GitHub issue",
  },
  home: {
    hero: {
      titleLine1: "面向",
      titleAccent: "agentic apps 的框架",
      body: "不用在 app 與 agent 之間做選擇。Agent-Native app 兩者兼具。",
      primaryCta: "試用一個 app",
      secondaryCta: "閱讀檔案",
    },
    code: {
      quickStartComment: "用一條指令建立 app",
      skillInstallComment: "把 Agent-Native 規劃加入你已經使用的 coding agent",
      frameworkComment: "一個 action 驅動 agent、UI、HTTP、MCP、A2A 和 CLI。",
      frameworkDescription: "從本機 app-agent loop 打招呼。",
    },
    actionSurface: {
      eyebrow: "真正為代理而生，不是外掛式 AI",
      title: "一個 action 打開完整能力面",
      body: "只定義一次操作。Agent-Native 會把它變成 UI action、agent 工具、HTTP 端點、MCP/A2A 能力面、CLI 指令、權限檢查和稽核紀錄。",
      buildAction: "建立一個 action",
      benefits: {
        oneActionDefinition: {
          title: "一個 action 定義",
          body: "UI、agent、HTTP、MCP、A2A 和 CLI 都呼叫同一個操作。",
        },
        scopedByDefault: {
          title: "預設具備範圍控管",
          body: "Auth、分享、治理與稽核日誌會隨著工作一起生效。",
        },
        headedOrHeadless: {
          title: "Apps、automations 與 agents",
          body: "同一個 operation 可從 chat、UI、排程工作、佇列、外部 agents 或 scripts 執行。",
        },
        contextRichInput: {
          title: "富含脈絡的輸入",
          body: "聊天、語音、skills、指令與 UI 狀態都會留在循環中。",
        },
        openAgentProtocols: {
          title: "開放的 agent 協定",
          body: "A2A、MCP、MCP apps 和外部 agents 都是框架級原語。",
        },
        observableByDesign: {
          title: "設計上即可觀測",
          body: "Trace、eval、回饋與稽核歷史讓 agent 工作可被檢查。",
        },
      },
    },
    modules: {
      pageEyebrow: "模組化框架",
      title: "面向 agentic 應用的內建模組",
      body: "這些生產級部分經過人工驗證，agent 不應該從零臨時發明。你可以直接使用、檢查原始碼，或在應用需要不同能力時替換模組。",
      pageBody:
        "Agent-Native 提供經過人工驗證的生產級元件，避免 agent 從零 improvisation。你可以直接使用、檢查原始碼，或在產品需要不同能力時替換模組。",
      viewAll: "查看所有模組",
      browseApps: "瀏覽由模組打造的應用",
      items: {
        autoStateSyncing: {
          title: "自動狀態同步",
          body: "Agent 的變更會更新 UI，而 UI 狀態也會持續對 agent 可見，不需要另一座橋。",
        },
        actions: {
          title: "操作 actions",
          body: "一次定義工作，然後從 UI、agent、HTTP、MCP、A2A 和 CLI 使用。",
        },
        sqlStateOrm: {
          title: "PostgreSQL 狀態與 ORM",
          body: "持久應用資料、application state、遷移，以及 PostgreSQL/PGlite schema。",
        },
        dbAdmin: {
          title: "資料庫管理",
          body: "Agent 可讀的 schema、查詢介面、遷移與管理工具，不必自建後台。",
        },
        authGovernance: {
          title: "驗證與治理",
          body: "登入、組織、多租戶、權限、核准與策略 hook。",
        },
        sharing: {
          title: "分享能力",
          body: "分享連結、限定存取、公開或私有資源、留言與審閱介面。",
        },
        realtimeCollaboration: {
          title: "即時協作",
          body: "多人編輯、線上狀態、樂觀 UI，以及伺服器支援的協調。",
        },
        agentInteroperability: {
          title: "Agent 互操作",
          body: "A2A、MCP、MCP apps、外部 agents、harness agents 與跨應用交接。",
        },
        automationsQueues: {
          title: "自動化與佇列",
          body: "事件觸發工作、排程任務、背景執行與可靠 mutations。",
        },
        agentUiSurface: {
          title: "Agent UI 能力面",
          body: "聊天、skills、指令、生成式 UI、語音輸入與 agent 可見脈絡。",
        },
        observability: {
          title: "可觀測性",
          body: "Trace、eval、回饋、實驗，以及證明 agents 做了什麼的證據。",
        },
        workspaces: {
          title: "工作區",
          body: "可組合的 agentic apps 能互相探索，並透過 A2A 協調。",
        },
        sourceOwnership: {
          title: "原始碼所有權",
          body: "文件和原始碼位在 agents 可以檢查、擁有、eject、patch 或替換的位置。",
        },
        auditLogs: {
          title: "稽核日誌",
          body: "持久記錄人和 agent 的變更，並依使用者可存取的資源限定範圍。",
        },
      },
    },
    framework: {
      title: "面向 agent-native apps 的框架",
      body1:
        "Agent-Native 是一個開放原始碼框架，用來建置 agentic applications：從 Chat 開始，定義共享 actions，再圍繞同一份 state 新增 UI、jobs 和協作。",
      body2:
        "使用本機 PGlite 或託管 PostgreSQL，以及你自己的託管服務、模型堆疊和 app 程式碼。",
      cta: "閱讀框架指南",
      primitives: {
        actions: {
          title: "行動",
          description: "只定義一次工作。從 agent、UI、API、MCP 和 A2A 使用它。",
        },
        sharedState: {
          title: "共用狀態",
          description:
            "由 SQL 支撐的 app 狀態讓人、agents 和 sessions 保持同步。",
        },
        agentRuntime: {
          title: "agent runtime",
          description:
            "app-agent loop、tools、skills、memory、jobs 和可觀測性一起交付。",
        },
        postgresSpecific: {
          title: "PostgreSQL 專用",
          description:
            "使用框架的 PostgreSQL schema 幫助程式，在本機使用 PGlite，或在任何 Nitro 相容主機上使用託管 Postgres。",
        },
      },
    },
    templates: {
      title: "試用一個 Agent-Native app",
      eyebrow: "從一個可執行的 app 開始，讓 agent 繼續改進它。",
      cta: "檢視 apps",
    },
    skills: {
      title: "用一個 skill 試試",
      body: "用一條指令，把視覺化規劃和 PR recaps 加到 Claude Code、Codex、Cursor、Pi、OpenCode 或 VS Code。",
      planBody:
        "在改程式碼之前，先檢視帶有圖表、線框、檔案地圖和評論的可審閱 plans。",
      recapBody:
        "用 PR 或 diff 的視覺化摘要，讓 reviewers 在原始程式碼行之前先看清整體形狀。",
      cta: "瀏覽 Skills Guide",
    },
    connected: {
      title: "agent 和 UI 完全連線",
      body: "agent 和 UI 是同一系統裡的平等成員。每個 action 都雙向可用：點選它，或直接提出請求。",
      tabs: {
        agentSees: {
          title: "agent 能看到一切",
          description: "它可以讀取和更新應用中的任何 UI、任何資料、任何狀態。",
        },
        uiTalks: {
          title: "UI 與 agent 對話",
          description:
            "按鈕、表單和 workflows 會把結構化內容推給 agent，讓所有引導流程都透過 agent，包括 skills、rules 和 instructions。",
        },
        agentUpdates: {
          title: "agent 更新自己的程式碼",
          description:
            "它可以修改 app 本身來改變 features 和功能。你的 tools 會越來越好。",
        },
        everything: {
          title: "一切都雙向工作",
          description:
            "UI 中可用的每個 action 也都可供 agent 使用。你可以點選來做事，也可以讓 agent 去做。",
        },
      },
    },
    comparison: {
      titleLine1: "不必在 app 和 agent 之間二選一。",
      titleAccent: "Agent-Native apps 二者兼備。",
      columns: {
        saas: "SaaS 工具",
        agents: "原始 AI Agents",
        internal: "內部工具",
        native: "Agent-Native App",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "定制",
        ownership: "所有權",
      },
      cells: {
        polishedButRigid: "精致但僵硬",
        none: "無",
        mixedQuality: "品質參差",
        fullUi: "完整 UI，自訂即用",
        boltedOn: "後加上去",
        powerful: "強大",
        shallowlyConnected: "淺層連線",
        agentFirst: "Agent-first，已整合",
        cant: "不能",
        instructionsAndSkills: "instructions 和 skills",
        fullHighMaintenance: "完整，但維護成本高",
        agentModifies: "Agent 修改 app",
        rented: "租來的",
        somewhatYours: "部分屬於你",
        youOwnCode: "程式碼歸你所有",
      },
    },
    quickStart: {
      title: "從一條指令開始",
      body: "一條指令會建立一個聊天優先的本機 app，背後有 actions、durable threads 和 PGlite 支撐。只有 automation-first workflow 暫時不需要瀏覽器 UI 時才使用 `--headless`。",
    },
    finalCta: {
      title: "為 agentic 時代而建的軟體",
      body: "從一條指令或 durable action 開始，讓它跑過 app-agent loop，然後在不重寫操作的情況下成長為 UI、jobs 和協作。開放原始碼。Cloneable SaaS。屬於你。",
      primaryCta: "試用一個 app",
      secondaryCta: "閱讀檔案",
      githubCta: "在 GitHub 檢視",
    },
    batteries: {
      titleLine1: "內建全套能力，",
      titleLine2: "久經實战檢驗",
      body: "不必從空白提示詞和臨時拼湊的程式碼開始，Agent-Native 為代理提供建置真實軟體所需的可靠部件和最佳實踐。",
      browseToolkits: "瀏覽工具包",
    },
    featureCloud: {
      notifications: "通知",
      recurringJobs: "週期工作",
      actions: "行動",
      agentTeams: "代理團隊",
      monorepos: "莫諾回購",
      permissions: "權限",
      rbac: "RBAC",
      organizations: "組織",
      workspaceSecrets: "工作區金鑰",
      docsSearch: "檔案搜尋",
      sourceSearch: "來源碼搜尋",
      contextAwareness: "脈絡感知",
      observability: "可觀測性",
      realtimeSync: "即時同步",
      sqlState: "SQL 狀態",
      multiTenancy: "多租戶",
      dataLoaders: "資料載入器",
      liveQueries: "即時查詢",
      agentInstructions: "代理須知",
      providerGrants: "提供者補助金",
      comments: "評論",
      reviewLinks: "檢視連結",
      privacyControls: "隱私控制",
      skills: "技能",
      security: "安全性",
      auditLogs: "審核記錄",
      workspaces: "工作空間",
      voiceInput: "語音輸入",
      mcpApps: "MCP 應用程式",
      generativeUi: "生成式 UI",
      toolCalls: "工具呼叫",
      agentSidebar: "代理側邊欄",
      sharedActions: "共同行動",
      uiSurfaces: "UI 表面",
      i18n: "i18n",
      mcpAuth: "MCP 授權",
      battleTestedComponents: "久經實战的基礎模組",
      mcpA2a: "MCP + A2A",
      externalAgents: "外部代理",
      a2aHandoffs: "A2A 切換",
      humanHandoff: "人工切換",
      agentContext: "代理脈絡",
      durableResume: "持久恢復",
      extensions: "擴充功能",
      sharingPrivacy: "分享與隱私",
      realTimeCollaboration: "即時協作",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "MCP 伺服器",
      scopedAccess: "範圍存取",
      dbAdapters: "資料庫轉接器",
      auth: "授權",
      approvals: "核准",
      automations: "自動化",
      governance: "治理",
      jobs: "工作機會",
      agUi: "AG-UI",
      dispatch: "調度",
      backgroundRuns: "背景執行",
      rateLimits: "速率限制",
      queues: "佇列",
      cronSchedules: "Cron 時間表",
      analytics: "分析",
      experiments: "實驗",
      feedbackLoops: "意見回饋迴圈",
      fileUploads: "檔案上傳",
      evals: "埃瓦爾斯",
      templates: "應用程式",
      providerApis: "提供者 APIs",
      agentWebSurfaces: "代理網路表面",
      templateSkills: "應用程式技巧",
      oneClickForks: "一鍵建立 app",
      localFileMode: "本機檔案模式",
      memory: "記憶",
      webhooks: "網路鉤子",
      http: "HTTP",
      selfEditingCode: "自編輯程式碼",
      cli: "CLI",
      crossAppSso: "跨應用 SSO",
      schemaMigrations: "架構遷移",
      hostedDeploys: "託管部署",
      environmentSetup: "環境設定",
      oauthCallbacks: "OAuth 回呼",
      exports: "出口",
      dashboards: "儀表板",
    },
  },
  common: {
    copied: "已複製",
    copyFailed: "複製失敗",
    copyCommand: "複製指令",
    copyCode: "複製程式碼",
    tryIt: "試用",
    customizeIt: "自訂",
    editOnline: "線上編輯",
    runLocally: "本機執行",
    viewDocs: "檢視檔案",
    source: "來源",
    readDocs: "閱讀檔案",
    signIn: "登入",
    tryTemplateFree: "免費試用 {{name}}",
    designForFree: "免費設計",
    recordForFree: "免費錄製",
    getStarted: "開始使用",
    freeAndOpenSource: "100% 免費 • 開放原始碼",
    viewAllApps: "查看所有應用",
  },
  homepage: {
    apps: {
      title: "使用 Agent-Native 打造的應用程式",
      compare: "與 Next.js、Remix 和 Astro 比較",
    },
    hero: {
      title: "讓應用程式適應每一位使用者的框架",
      bodyLine1: "大家可以用模組，把你應用程式的任何部分改成自己喜歡的樣子。",
      bodyLine2: "使用你自己的 LLM，隨處部署。",
      tryAnApp: "試用應用程式",
    },
    install: {
      copyCommand: "複製安裝指令",
    },
    mods: {
      title: "用模組自訂一切",
      body: "分享應用程式的程式碼後，大家可以改變它的外觀、重新安排版面，還能加入你從沒想到的功能。只要把想法告訴 AI 代理程式，或者加入別人做好的模組。模組修改的是應用程式本身的程式碼，所以任何部分都可以改。",
      link: "如何製作模組",
      original: "原版行事曆應用程式",
      versions: {
        family: "適合家庭的行事曆",
        freelancer: "適合自由工作者的行事曆",
        day: "一次只看一天的行事曆",
      },
    },
    actions: {
      title: "一個 Action 驅動所有能力面",
      bodyLine1: "使用 defineAction() 一次定義一項能力。",
      bodyLine2: "你的 agent、UI、HTTP 用戶端和整合功能都會呼叫同一份程式碼。",
      diagramAlt: "一個 Action 驅動 UI、MCP、Agent 對話、A2A、HTTP API 和 CLI",
    },
    builtIn: {
      title: "你的 agent 所需的一切",
      body: "UI、脈絡、資料、權限和基礎設施都已連接在一起。",
      pillars: {
        screens: {
          title: "完整的應用程式介面",
          body: "為使用者提供熟悉的畫面，用於瀏覽、編輯和審閱工作。",
        },
        agentChat: {
          title: "內嵌 agent 對話",
          body: "讓使用者在同一個 UI 中委派工作、提問和查看結果。",
        },
        sharedState: {
          title: "共用的應用狀態",
          body: "agent 知道使用者正在查看、選取和編輯的內容。",
        },
        sharedSql: {
          title: "共用的 PostgreSQL 資料",
          body: "使用者和 agent 讀取並更新同一份可信資料來源。",
        },
        skillsMemory: {
          title: "Skills 與 memory",
          body: "為 agent 提供可重複使用的專業知識和持久脈絡。",
        },
        automations: {
          title: "自動化",
          body: "按排程或事件自動執行 agent 工作。",
        },
        agentTeams: {
          title: "Agent 團隊",
          body: "在同一個工作區或相互連接的 agent 之間，把工作委派給專業 agent。",
        },
        auth: {
          title: "身分驗證與組織",
          body: "登入、使用者帳號和組織成員關係均已內建。",
        },
        sharing: {
          title: "分享與權限",
          body: "控制誰可以查看、留言、編輯或管理分享的內容。",
        },
      },
    },
    stack: {
      title: "使用你自己的技術堆疊",
      body: "Agent-Native 是開放原始碼 TypeScript。選擇你的模型、PostgreSQL 資料庫和代管方式，並將應用程式碼保留在你的程式碼儲存庫中。",
      integrations: "查看所有整合",
    },
    showcase: {
      scrollLeft: "向左捲動應用",
      scrollRight: "向右捲動應用",
    },
    bottomCta: {
      title: "打造你的第一個應用程式",
      body: "Agent 和 UI 共享相同的能力。使用你自己的 LLM，並隨處部署。",
    },
    footer: {
      tagline: "適應每個人的應用程式。",
      framework: "框架",
      resources: "資源",
      community: "社群",
      company: "公司",
      overview: "概覽",
      docs: "文件",
      download: "下載",
      apps: "應用",
      privacyPolicy: "隱私權政策",
      saasTerms: "SaaS 條款",
      legalResources: "法律資源",
    },
  },
  gettingStarted: {
    tabs: {
      label: "選擇建置方式",
      local: "本機建置",
      localDescription: "使用 CLI 在你的電腦上建置。",
      cloud: "雲端建置",
      cloudDescription: "使用 Builder.io 在瀏覽器中建置。",
    },
    cloud: {
      intro:
        "不需安裝任何東西，就能建置相同的應用程式。描述您想要的內容，代理會在 Builder 為您託管的工作區中撰寫並執行程式碼。",
      stepOneTitle: "建立 Builder 帳號",
      stepOneBody:
        "使用 Builder 帳號在瀏覽器中建置。免費開始，不必自備 API 金鑰。",
      stepTwoTitle: "開始輸入提示",
      stepTwoBody: "用自然語言描述您想建立的內容，代理會為您建立。",
      stepThreeTitle: "部署",
      stepThreeBody: "準備好後，在 Builder 中一鍵部署您的 agent 及其 UI。",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "郵件",
        description: "在原有的 Gmail 收件匣中閱讀及回覆郵件。",
      },
      calendar: { name: "行事曆", description: "與現有的 Google 日曆同步。" },
      content: { name: "文件", description: "同步 Notion 工作區中的頁面。" },
      "team-chat": {
        name: "團隊聊天",
        description: "連結團隊現有的 Slack 工作區。",
      },
      design: { name: "設計", description: "將點子做成互動式原型。" },
      clips: { name: "螢幕錄影", description: "錄製螢幕並分享操作示範。" },
    },
    title: "您擁有的開放原始碼、Agent-Native 應用程式",
    eyebrow: "從一個可執行的 app 開始，讓 agent 繼續改進它。",
    body: "你可以自訂一切。",
    firstPartyTitle: "Agent-Native 官方應用程式",
    downloadDesktopApp: "下載桌面應用程式",
    legacyApps: "舊版應用程式",
    community: "想要空白應用？從框架指南開始從零建置。",
    createYourOwn: "從零開始",
    communityTitle: "社群應用程式",
    communityDescription:
      "探索由作者維護的社群應用程式。有託管版本時可以先體驗，也可以查看原始碼並自行自訂。",
    submitCommunityTemplate: "提交應用程式",
    communityEmpty:
      "社群目錄現已開放。請發佈專注於明確情境的 Agent-Native 應用程式並提交收錄。",
    publishGuide: "閱讀發佈指南",
    communityTrust:
      "社群應用程式屬於第三方程式碼。執行前請檢查原始碼、授權、相依套件和安裝指令碼。",
    copyCommunityInstallCommand: "複製安裝指令",
    viewRepository: "查看儲存庫",
    tryCommunityDemo: "體驗示範",
    customizeDescription: "以這個應用程式為起點。",
    customizeOnline: "線上",
    customizeOnlineBadge: "加入等候名單",
    customizeLocally: "本機",
    newerAppNote: "桌面應用程式會開啟較新版本的 {{name}}，與此範本各自獨立。",
    communityNew: "新應用程式",
    communityComingSoon: "即將推出",
    communityGithubStars: "{{count}} 個 GitHub 星星",
    tryCommunityApp: "試用應用程式",
    viewCommunitySource: "查看原始碼",
    communityEyebrow: "社群應用程式",
    communityScreenshots: "螢幕截圖",
    previousScreenshot: "上一張螢幕截圖",
    nextScreenshot: "下一張螢幕截圖",
    communityNoScreenshots: "審核後，螢幕截圖會顯示在這裡。",
    communityScreenshotAlt: "{{name}} 螢幕截圖 {{index}}",
    communityNoHostedVersion: "託管版本即將推出。透過原始碼連結追蹤開發進度。",
    communitySubmissionTitle: "分享社群應用程式",
    communitySubmissionDescription:
      "告訴我們在哪裡找到你的應用程式以及它的用途。我們會在刊登前先審核這些資訊。",
    communitySubmissionName: "應用程式名稱",
    communitySubmissionNamePlaceholder: "客戶支援中心",
    communitySubmissionUrl: "應用程式 URL",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "描述",
    communitySubmissionDescriptionPlaceholder: "應用程式做什麼，適合哪些人？",
    communitySubmissionRepository: "GitHub 儲存庫（選填）",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "螢幕截圖（選填）",
    communitySubmissionScreenshotsPlaceholder: "將最多 5 張圖片拖曳到這裡",
    communitySubmissionScreenshotDropHint:
      "PNG、JPG 或 WebP。每張不超過 1.5 MB。",
    communitySubmissionScreenshotSlot: "螢幕截圖 {{index}}",
    communitySubmissionScreenshotsAdd: "新增螢幕截圖",
    communitySubmissionScreenshotsCount: "已選取 {{count}} / 5",
    communitySubmissionScreenshotRemove: "移除螢幕截圖 {{index}}",
    communitySubmissionSubmit: "提交應用程式",
    communitySubmissionReady: "謝謝。我們會在刊登前審核你的應用程式。",
    communitySubmissionNameError: "請輸入應用程式名稱。",
    communitySubmissionDescriptionError: "請新增簡短描述。",
    communitySubmissionUrlError: "請輸入有效的應用程式連結，例如 example.com。",
    communitySubmissionRepositoryError: "請輸入 GitHub 儲存庫連結。",
    communitySubmissionScreenshotsError:
      "請使用 PNG、JPG 或 WebP 圖片，每張不超過 1.5 MB，最多上傳 5 張。",
    communitySubmissionSubmitError:
      "目前無法提交。請檢查標記的欄位後再試一次。",
    communitySubmissionSubmitting: "提交中…",
  },
  buildFromScratch: {
    title: "從零開始建置",
    description: "從框架指南開始，或使用 Builder.io 的雲端編碼代理在線上建置。",
    readDocs: "閱讀文件",
    buildOnline: "線上建置",
    popoverTitle: "在瀏覽器中建置",
    popoverBody: "使用 Builder.io 在雲端快速產生 agent-native 應用程式。",
    waitlistBody:
      "Builder.io 可以在雲端啟動並自訂 agent-native app — 包含 actions、auth、SQL 狀態與 agent chat。加入等候名單以取得早期存取權。",
    emailLabel: "電子郵件",
    emailPlaceholder: "you@company.com",
    joinWaitlist: "加入等候名單",
    joining: "正在加入…",
    joined: "你已在等候名單中。線上建置存取開放時，我們會寄信通知你。",
    invalidEmail: "請輸入有效的電子郵件地址。",
    submitError: "無法加入等候名單。請再試一次。",
    waitlistUnavailable: "此環境目前無法加入等候名單。請改用託管的文件網站。",
    launchBuilder: "啟動 Builder",
    newAppPrompt: "建立新的 Agent-Native 應用程式。",
    customizeTemplatePrompt:
      "根據我的工作流程自訂 Agent-Native {{template}} 範本。",
  },
  templateCard: {
    pasteIntoTerminal: "貼上到您的終端中。",
    newToCli: "CLI 新手？",
    screenshotAlt: "{{name}} 應用程式螢幕截圖",
  },
  templateDetail: {
    allTemplates: "所有應用程式",
    notFoundMetaTitle: "未找到應用程式 — Agent-Native",
    notFoundTitle: "找不到應用程式",
    notFoundBody: "瀏覽應用程式目錄以尋找可用的應用程式。",
    badge: "Agent-Native {{name}}",
    title: "{{name}} 應用程式",
  },
  templates: {
    clips: {
      replaces: "替代或增強 Loom、Granola 和 Wisprflow",
      description: "錄製螢幕、會議和語音筆記，讓代理了解發生了什麼並採取行動。",
    },
    plan: {
      replaces: "面向 Codex、Claude Code 和編碼代理的視覺化計畫模式",
      description:
        "把視覺化計畫作為 app-backed skill 安裝。你的編碼代理可以開啟包含圖表、線框、原型、註解、評論和可共用評審連結的結構化計畫。",
    },
    design: {
      replaces: "Agent-Native 設計工作室",
      description:
        "將提示轉化為符合你的設計系統的互動式設計，同時由代理根據回饋完善每個畫面。",
    },
    content: {
      replaces: "替換或增強 Obsidian 為 MDX、Notion、Google Docs",
      description:
        "處理你的文件，同時由代理以你的語氣草擬內容、建立互動式內容並發布到你的網站。",
    },
    slides: {
      replaces: "替換或增強 Google Slides、Pitch",
      description:
        "根據提示或現有投影片建立符合品牌且可編輯的簡報，代理可以建立、編輯和完善。",
    },
    analytics: {
      replaces: "Amplitude 和 FullStory 的開放原始碼替代品",
      description:
        "連接你的資料，讓代理以淺白語言回答問題，並將結果轉化為圖表和儀表板。",
    },
    mail: {
      replaces: "替換或增強 Superhuman、Gmail",
      description:
        "一個鍵盤優先的收件匣，代理可以排列郵件優先順序、草擬回覆、摘要對話串並持續跟進。",
    },
    forms: {
      replaces: "替換或增強 Typeform、Google Forms",
      description:
        "Agent-Native 表單生成器。根據提示生成表單，以可視方式或對話方式編輯欄位，並將提交內容傳送到 Slack、Discord、Google Sheets 或 webhooks。",
    },
    assets: {
      replaces: "替換或增強 DAMs、品牌資產庫和 AI 媒體生成器",
      description:
        "為代理提供共用的品牌指南、圖片和影片庫，以便在各個應用程式中建立和選擇符合品牌的媒體。",
    },
    calendar: {
      replaces: "替換或增強 Google Calendar、Calendly",
      description:
        "整合你的多個 Google 日曆，讓代理尋找空檔、安排或重新安排活動，並管理預約。",
    },
    dispatch: {
      replaces: "Agent-Native 應用程式的工作控制",
      description:
        "對堆堆疊中的每個代理進行集中訊息傳遞和管理。透過 Slack、Telegram 或網路與您的代理交談；透過 A2A 路由作業、保留記憶、核准操作以及跨應用程式委派。",
    },
    chat: {
      replaces: "適合您自己的代理的最小 ChatGPT 風格應用程式",
      description:
        "Chat - 第一個應用程式支架，具有耐用的對話串、標準側邊欄、操作、驗證、即時同步以及用於新增螢幕或插入您自己的代理後端的幹淨路徑。",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "常見問題",
      title: "常見問題解答",
    },
    analytics: {
      s001: "Analytics 範本螢幕截圖",
      s002: "資料連線器",
      s003: "圖表型別",
      s004: "查詢瀏覽器",
      s005: "自然語言",
      s006: "所有範本",
      s007Primary: "Amplitude 和 FullStory 的",
      s007Secondary: "開放原始碼替代品",
      s008: "連線任何資料來源，提示任何圖表，建置可重複使用的儀表板 - AI 代理寫入 SQL。",
      s009: "試用",
      s010: "你能做什麼",
      s011: "更換分析堆堆疊所需的一切。",
      s012: "自然語言查詢",
      s013: "用簡單的英語詢問。代理寫入 SQL 並建置圖表。",
      s014: "可重複使用的儀表板",
      s015: "具有日期控制項、子檢視和可調整大小的面板的持久儀表板。",
      s016: "直接 BigQuery 存取歷史紀錄、行計數和可共用 URL。",
      s017: "自我提升",
      s018: "代理修改應用程式本身。需要新的圖表型別嗎？就問吧。",
      s019: "連線一切",
      s020: "適用於流行服務的多個內建連線器。代理根據需要編寫新的。",
      s021: "CRM 和收入",
      s022: "工程",
      s023: "GitHub、Jira、Sentry — PR、票據、衝刺和錯誤跟蹤。",
      s024: "基礎設施",
      s025: "通訊",
      s026: "Content 和 SEO",
      s027: "社群",
      s028: "生活資料字典",
      s029: "帶有查詢範本、連線模式、已知問題和更新頻率的指標定義。從 Notion 與社群驅動的驗證同步。",
      s030: "每個指標的查詢範本和範例輸出",
      s031: "透過審閱者核准進行信任評分和驗證",
      s032: "AI 支援的指標建議和發現",
      s033: "紀錄資料滯後、依賴性和有效日期範圍",
      s034: "每週活躍使用者數",
      s035: "每日",
      s036: "約 2 小時",
      s037: "不包括內部 @company 電子郵件",
      s038: "已驗證 ✓",
      s039: "比較如何",
      s040: "儀表板 UI",
      s041: "是的，剛性的",
      s042: "No",
      s043: "是的，完全可自訂",
      s044: "有限公司",
      s045: "是的，短暫的",
      s046: "是的，持久圖表",
      s047: "內建 SDKs",
      s048: "手動上傳",
      s049: "多種來源+定制",
      s050: "資料字典",
      s051: "基礎",
      s052: "具有脈絡的完整指標",
      s053: "定制化",
      s054: "僅設定",
      s055: "僅提示",
      s056: "完整來源程式碼",
      s057: "定價",
      s058: "每個座位、每個事件",
      s059: "訂閱",
      s060: "免費和開放原始碼",
      s061: "幾分鐘內即可開始使用",
      s062: "從範本開始，連線資料，開始建置儀表板。",
      s063: "閱讀檔案",
      s064: "檢視所有範本",
      heroEyebrow: "Analytics",
      heroTitle: "問一個問題。取得圖表、查詢和上下文。",
      heroDescription:
        "將倉庫、產品和收入資料整合在一起。代理程式檢查您的指標定義，編寫 SQL，並將答案轉換為可重複使用的儀表板。",
      heroCta: "探索你的資料",
      useCasesHeading: "追蹤從指標到會話的訊號",
      useCasesBody:
        "將推理放在每個結果旁邊，然後將圖表放入儀表板或會話調查中。",
      useCase1Title: "解釋活化的變化",
      useCase1Body:
        "比較對話中的群組和頻道。代理程式使用您記錄的指標定義、編寫查詢並顯示更改背後的證據。",
      useCase2Title: "建立生活收入審查",
      useCase2Body:
        "要求代理商將計費、CRM 或倉庫指標合併到儀表板中。過濾器和麵板將保留供您下次查看。",
      useCase3Title: "追蹤真實會話的指標",
      useCase3Body:
        "從峰值或錯誤轉移到背後的會話。檢查控制台和網路活動，然後與代理程式共用臨時診斷上下文。",
      keyFeaturesEyebrow: "核心功能",
      keyFeaturesHeading: "查詢、視覺化與探索所需的一切",
      feature1Title: "跨連接數據詢問",
      feature1Body:
        "詢問倉庫、產品和收入來源的問題。代理人將答案轉化為圖表並支持後續細分。",
      feature2Title: "客服人員可以編輯的儀表板",
      feature2Body:
        "讓代理程式添加或重塑面板、過濾器和故障。變更保留在您的團隊可以共用的可重複使用的儀表板中。",
      feature3Title: "可見的 SQL 和指標上下文",
      feature3Body:
        "檢查結果背後的查詢以及用於寫入結果的指標定義。當您需要更多控制時優化 SQL。",
      feature4Title: "資料來源的一個工作區",
      feature4Body:
        "連接 BigQuery、GA4、產品分析、HubSpot 和 Stripe，然後從同一應用程式探索其允許的數據。",
      feature5Title: "代理遵循的定義",
      feature5Body:
        "記錄度量規則、聯接、範例和已知問題。分析在編寫查詢時向代理提供該上下文。",
      feature6Title: "帶有診斷功能的會話重播",
      feature6Body:
        "從錯誤跳到記錄，並查看控制台和網路事件。共享臨時診斷連結以進行代理協助調查。",
      finalCtaHeading: "從一個關於資料的問題開始",
      finalCtaBody: "連線一個資料來源，請你的 AI 代理產生第一張圖表。",
      finalCtaButton: "探索你的資料",
      faq: {
        question1: "什麼是 Agent-Native Analytics？",
        answer1:
          "Agent-Native Analytics 是一款免費開源的 AI 分析工具。向 AI 代理詢問已連線資料的相關問題、檢查查詢，並建立可重複使用的儀表板。它還包含工作階段重播、錯誤追蹤和正常運行時間監控。",
        question2: "使用 Analytics 需要懂 SQL 嗎？",
        answer2:
          "你可以用一般語言提問，讓你的 AI 代理撰寫查詢。對於 BigQuery，你也可以在 Explorer 中選取資料表、指標和篩選條件來建立圖表。SQL 一律可供檢視，熟悉你資料的人可能需要協助連接來源和定義指標。",
        question3: "我可以連線哪些資料來源？",
        answer3:
          "支援的來源包括 BigQuery、Google Analytics 4、Amplitude、Mixpanel、PostHog、HubSpot 和 Stripe。每個來源都需要適當的憑證，或授予 Analytics 的共用工作區連線。可取得的答案取決於你連線的資料和權限。",
        question4: "我可以使用自己的指標定義嗎？",
        answer4:
          "可以。使用資料字典記錄定義、資料表與欄位名稱、查詢範例，以及例外狀況，例如排除內部帳戶。你的 AI 代理在撰寫查詢時可以運用這些定義。核對商業指標時，請檢視 SQL 與結果。",
        question5: "我可以共用儀表板並排程報告嗎？",
        answer5:
          "可以。以檢視者、編輯者或管理員權限與團隊成員或組織共用儀表板。你也可以排程包含目前儀表板結果的電子郵件報告，或為想追蹤的條件設定提醒。",
      },
    },
    calendar: {
      s001: "Calendar 範本螢幕截圖",
      heroEyebrow: "Calendar",
      heroTitle: "找到時間、預訂會議並與代理商一起調整您的一天",
      heroDescription:
        "日曆將您的 Google 日曆和空閒規則結合在一起，以便客服人員可以找到共享空缺職位、準備預訂並協助更新活動。",
      heroCta: "開始安排行程",
      useCasesHeading: "讓代理處理調度細節",
      useCasesBody:
        "檢查跨日曆的實際可用性，然後在建立或移動會議之前查看明確的提案。",
      useCase1Title: "將預訂連結變成準備好的會議",
      useCase1Body:
        "僅提供尊重工作時間、通知和緩衝的時間。收集您需要的詳細信息，然後在訪客預訂時添加視頻鏈接。",
      useCase2Title: "找到一個人人都可以製作的老虎機",
      useCase2Body:
        "請客服人員比較與會者的空閒/忙碌時間和日曆疊加。它會傳回共享的空缺及其檢查的日曆。",
      useCase3Title: "重新安排而不丟失線程",
      useCase3Body:
        "要求稍後安排時間，讓客服人員檢查來賓、保留會議詳細資訊並準備更新的邀請供您審核。",
      keyFeaturesEyebrow: "核心功能",
      keyFeaturesHeading: "排程、預約與改期所需的一切",
      feature1Title: "自然語言調度",
      feature1Body:
        "要求代理檢查可用性、提議時間並創建或移動活動及其嘉賓和會議詳細資訊。",
      feature2Title: "跨帳戶的可用性",
      feature2Body:
        "一起查看連接的 Google 日曆，並將唯讀來源作為日程上下文包含在內。",
      feature3Title: "預訂頁麵包含攝取量",
      feature3Body:
        "為不同會議類型建立鏈接，設定持續時間和預訂問題，並讓客人選擇可用時段。",
      feature4Title: "塑造每個老虎機的規則",
      feature4Body:
        "設定工作時間、緩衝時間、通知、時區和預訂範圍，以便建議時間和公共時間適合您的日程安排。",
      feature5Title: "真正的多主機檢查",
      feature5Body:
        "添加所需的共同主持人並在提供時間之前檢查他們的空閒/忙碌狀態。配置後，日曆也會考慮共用工作時間疊加。",
      feature6Title: "座席管理的會議跟進",
      feature6Body:
        "當代理商準備活動變更和更新邀請時，請附上 Google Meet 或 Zoom 詳細資訊。",
      finalCtaHeading: "把你的下一場會議加入行事曆",
      finalCtaBody: "用你的 AI 代理找到時間，或傳送一個預約連結。",
      finalCtaButton: "開始安排行程",
      s002: "Calendar 觀看次數",
      s003: "代理動作",
      s004: "預訂連結型別",
      s005: "所有範本",
      s006Primary: "開放原始碼",
      s006Secondary: "Google Calendar 和 Calendly 替代方案",
      s007: "多帳戶 Google Calendar 同步、可設定的可用性和可自訂的 Calendly 式預訂連結 - 並由 AI 代理代表您進行安排。",
      s008: "試用",
      s009: "登入僅使用基本 Google 身分，但連線 Calendar 同步要求存取行事曆。某些工作區管理員可能需要獲得託管示範的核准。在本機執行以使用您自己的 Google OAuth 用戶端。",
      s010: "你能做什麼",
      s011: "替換行事曆和日程安排堆堆疊所需的一切。",
      s012: "多個 Calendar 檢視",
      s013: "具有拖放事件管理功能的月、週和日檢視。",
      s014: "自然語言調度",
      s015: "告訴代理找到一個空檔、建立一個事件或重新安排——它會處理剩下的事情。",
      s016: "可自訂的預訂連結",
      s017: "建立多個具有不同持續時間和可用性的 Calendly 樣式預訂頁面。訪客選取一個有效的時段。",
      s018: "自我提升",
      s019: "代理修改應用程式本身。需要新的檢視或預訂流程？就問吧。",
      s020: "透過 OAuth 2.0 連線多個 Google 帳戶。從所有行事曆中擷取事件並建立同步回 Google 的事件。",
      s021: "具有自動權杖重新整理功能的多帳戶 OAuth 2.0",
      s022: "基於拉取的同步 — 無需 Webhook",
      s023: "在 Google 上建立、更新和刪除事件",
      s024: "建立可自訂的預訂連結，任何人都可以與您預訂時間。每個預訂型別的可設定可用性設定。",
      s025: "日期選取器+時段選取",
      s026: "尊重您的空閒時間和現有活動",
      s027: "訪客資訊采集+確認",
      s028: "代理驅動的調度",
      s029: "代理執行指令碼來同步行事曆、建立事件、檢查可用性和管理預訂。全部透過自然語言。",
      s030: "“同步我本月的 Google Calendar”",
      s031: "“下週二找個 30 分鐘的時間來參加團隊會議”",
      s032: "“每個工作日上午 9 點定期舉行站立會議”",
      s033: "“顯示我下週有空”",
      s034: "比較如何",
      s035: "行事曆 UI",
      s036: "飽滿、堅硬",
      s037: "最小",
      s038: "完整、完全可自訂",
      s039: "AI 調度",
      s040: "自然語言，全程掌控",
      s041: "預訂頁面",
      s042: "預約時段",
      s043: "是的，品牌有限",
      s044: "完全可自訂，擁有自己的域名",
      s045: "定制化",
      s046: "僅設定",
      s047: "僅品牌推廣",
      s048: "完整來源程式碼",
      s049: "定價",
      s050: "免費/工作空間",
      s051: "每席每月 $10+",
      s052: "免費和開放原始碼",
      s053: "幾分鐘內即可開始使用",
      s054: "從範本開始，連線 Google Calendar，並開始使用 AI 進行調度。",
      s055: "閱讀檔案",
      s056: "檢視所有範本",
      s057: "託管示範說明",
      s058: "雙向同步",
      faq: {
        question1: "Agent-Native Calendar 是什麼？",
        answer1:
          "Agent-Native Calendar 範本免費且開放原始碼。它是一款 AI 排程助理，可連線至 Google Calendar。使用 AI 代理管理活動、尋找會議時間，或分享預約連結讓其他人可以與你預約。",
        question2: "我可以連線哪些行事曆？",
        answer2:
          "連線多個 Google 帳戶，即可一起檢視它們的活動。新建與更新的活動會寫入所選帳戶的主要行事曆。你也可以顯示唯讀的 ICS 或 webcal 訂閱；這些並非與 Outlook 或 Apple 行事曆的雙向整合。共用的 Google 行事曆僅供檢視。",
        question3: "AI 代理能對我的行事曆做什麼？",
        answer3:
          "你的 AI 代理可以查看你的行程、尋找可用的會議時間，並建立或改期活動。當你請它尋找時間時，會檢查你的可用性規則與現有活動，在可存取的情況下還會檢查指定與會者的忙碌/空閒資訊。會議被預約前，由你選擇建議的時間。",
        question4: "其他人預約與我的會議需要帳戶嗎？",
        answer4:
          "不需要。任何擁有你公開預約連結的人，都能在不登入的情況下選擇可用時間並回答你的預約問題。預約完成後，對方會收到一個私人連結，用於改期或取消會議。",
        question5: "預約連結能檢查多位主持人的可用性嗎？",
        answer5:
          "可以。加入必要的共同主持人後，Calendar 會在提供時間之前檢查他們的忙碌/空閒資訊。若要同時遵守每位共同主持人設定的工作時間，你與該共同主持人須將彼此的行事曆加入為疊加層。若沒有這種相互共用，Calendar 只會檢查他們的忙碌/空閒資訊。",
      },
    },
    assets: {
      faq: {
        question1: "什麼是 Agent-Native Assets？",
        answer1:
          "Agent-Native Assets 是一款免費開源的品牌素材庫，具備 AI 圖片與影片生成能力。你可以整理現有媒體、提供品牌參考資料，並與 AI 代理協作，在多個專案中生成、編輯與重複使用素材。",
        question2: "Assets 如何運用我的品牌規範？",
        answer2:
          "把你的標誌、參考圖片、色彩和風格說明加入品牌套件。可重複使用的範本會針對特定內容類型提供生成指示。你的 AI 代理會依據這些脈絡來引導生成過程，你也可以在儲存前檢視並完善結果。",
        question3: "我可以上傳並整理現有的圖片和影片嗎？",
        answer3:
          "可以。上傳現有媒體，或透過 URL 匯入素材，然後將其與生成內容一起歸入素材庫和資料夾中。你可以瀏覽、搜尋素材庫，將素材當作參考再次使用，或將其匯出用於其他專案。",
        question4: "我的 AI 代理可以從其他應用程式呼叫 Assets 嗎？",
        answer4:
          "可以。透過 Assets 的 MCP 整合連接受支援的代理，即可在聊天中搜尋、生成與選擇媒體。Agent-Native 應用程式也可以請求素材或嵌入選擇器。實際可用的體驗取決於主應用程式及其與 Assets 的連接方式。",
        question5: "Assets 能在生成的圖片中使用我的真實標誌嗎？",
        answer5:
          "可以。在品牌套件中設定一個標準標誌，並在生成時啟用標誌合成。Assets 會在生成完成後把原始標誌置入圖片，因此影像模型不會重新繪製它。使用前請檢查標誌的位置以及周圍圖像的效果。",
      },
      s001: "Assets 應用程式截圖",
      imageCredits: "圖片署名",
      heroEyebrow: "Assets",
      heroTitle: "在對話中生成品牌形象",
      heroDescription:
        "描述您的需求，為您的代理商提供品牌套件或參考，並在對話過程中比較產生的變化。",
      heroCta: "產生一張圖片",
      useCasesHeading: "用 Assets 能做什麼？",
      useCasesBody:
        "建立行銷活動圖片，為新專案調整素材，或為團隊和 AI 代理提供共用的品牌素材庫。",
      useCase1Title: "建立行銷活動素材",
      useCase1Body:
        "請你的 AI 代理根據品牌參考資料產生部落格配圖、社群圖片或上市宣傳素材。比較不同選項，再完善你選中的那一個。",
      useCase2Title: "為新專案調整圖片",
      useCase2Body:
        "把一張現有圖片交給你的 AI 代理，說明你需要的改動，例如更換背景，或為標題預留空間。",
      useCase3Title: "在各項工作中共用品牌素材",
      useCase3Body:
        "把標誌、產品圖片和品牌參考資料集中存放，讓團隊成員和已連接的 AI 代理都能找到用於簡報、網站和其他專案的媒體。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "生成、完善與重複使用所需的一切",
      feature1Title: "品牌素材庫",
      feature1Body:
        "在素材庫和資料夾中整理上傳與生成的媒體。新增標誌、參考圖片和風格說明，供你的 AI 代理使用。",
      feature2Title: "AI 圖片與影片生成",
      feature2Body:
        "描述你需要的媒體，選擇你的品牌參考資料。產生多個圖片方案或短影片，儲存前先檢視結果。",
      feature3Title: "圖片編輯",
      feature3Body:
        "請你的 AI 代理編輯或重新設計一張圖片。以現有素材為參考，透過回饋持續完善。",
      feature4Title: "可重複使用的範本",
      feature4Body:
        "為部落格封面、社群圖片等常見工作儲存生成指示。將範本關聯到品牌套件，以重複使用其參考資料。",
      feature5Title: "原始標誌置入",
      feature5Body:
        "在品牌套件中設定你的標誌，並將其加入生成的圖片中。標誌合成會直接置入原始檔案，而不是重新生成一份。",
      feature6Title: "代理存取",
      feature6Body:
        "連接你的 AI 代理即可搜尋素材庫、生成媒體，並在聊天中選擇素材。受支援的應用程式還可以嵌入素材選擇器。",
      finalCtaHeading: "建立你的下一份品牌素材",
      finalCtaBody: "選好參考資料，告訴你的 AI 代理你需要什麼。",
      finalCtaButton: "產生一張圖片",
    },
    clips: {
      s001: "Clips 範本螢幕截圖",
      heroEyebrow: "Clips",
      heroTitle: "讓 AI 代理看得懂、聽得懂的螢幕錄製",
      heroDescription:
        "Clips 是一款免費開源的螢幕錄製工具,方便你與 AI 代理分享錯誤、意見回饋與操作示範。",
      heroCta: "錄製一段 Clip",
      useCasesHeading: "用 Clips 能做什麼?",
      useCasesBody:
        "從一段你自己錄的 Clip,或別人分享給你的 Clip 開始。把背景資訊交給你的 AI 代理,告訴它你需要什麼。",
      useCase1Title: "根據錄製的意見回饋採取行動",
      useCase1Body:
        "把錄製的意見回饋交給你的 AI 代理,請它整理成計畫或協助實作所需的變更。",
      useCase2Title: "調查一個回報的錯誤",
      useCase2Body:
        "把錯誤錄製內容分享給你的 AI 代理,請它調查出了什麼問題並規劃下一步。",
      useCase3Title: "根據錄製的需求說明進行創作",
      useCase3Body:
        "用錄製的需求說明來引導你的 AI 代理製作簡報、設計稿、內容或應用程式變更。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "錄製、轉錄、分享,一次到位",
      feature1Title: "AI 代理可讀取的錄製內容",
      feature1Body:
        "透過一個代理可讀取的連結,把 Clip 的逐字稿與帶時間戳記的圖片分享給你的 AI 代理。",
      feature2Title: "自動轉錄",
      feature2Body:
        "取得錄製、會議與口述內容的逐字稿。點選逐字稿的任一行即可跳回該時刻播放。",
      feature3Title: "瀏覽器偵錯記錄",
      feature3Body:
        "使用 Clips 的 Chrome 擴充功能,在錄製的同時擷取控制台錯誤與失敗的請求。",
      feature4Title: "內建 AI 代理",
      feature4Body:
        "向內建 AI 代理詢問某段 Clip 或整個資料庫的問題,並讓它在聊天中編輯逐字稿。",
      feature5Title: "可搜尋的錄製資料庫",
      feature5Body:
        "透過搜尋逐字稿來尋找 Clip。用資料夾、標籤與團隊空間整理你的錄製內容。",
      feature6Title: "按鍵口述輸入",
      feature6Body:
        "在桌面應用程式中按住 Fn 鍵,即可向其他應用程式口述輸入。在歷史記錄中可以回顧逐字稿與整理後的文字。",
      teammatesLine: "你的團隊成員可以在播放器中觀看同一段錄製內容。",
      teammatesLinkLabel: "閱讀代理分享指南",
      finalCtaHeading: "讓你的下一段 Clip 發揮作用",
      finalCtaBody: "錄製一段說明,或把一段分享的 Clip 交給你的 AI 代理。",
      finalCtaButton: "錄製一段 Clip",
      s002: "螢幕錄製",
      s003: "瀏覽器偵錯記錄",
      s004: "口授",
      s005: "能看到+聽到",
      s006: "所有範本",
      s007Primary: "AI 能看懂、聽懂的",
      s007Secondary: "螢幕錄製。",
      s008: "擷取瀏覽器除錯記錄、取得文字紀錄並使用內建聽寫。100% 免費、開放原始碼且可自訂。",
      s063: "取得個人化建議",
      s064: "將此提示貼上到 Claude、ChatGPT 或 Cursor 中，看看 Clips 會如何改變你的工作流程。",
      s009: "試試看",
      s010: "你能做什麼",
      s011: "紀錄、轉錄和偵錯 — 一個應用程式、一個庫，無需訂閱堆堆疊。",
      s012: "一鍵錄屏",
      s013: "自動逐字稿",
      s014: "每次螢幕錄製、會議和聽寫都會有完整的紀錄。代理可以將其用作音訊層，觀眾可以點選任意行跳轉到該時刻。",
      s015: "一鍵通聽寫",
      s016: "可搜尋 Video 庫",
      s017: "螢幕錄影、會議紀錄和聽寫都編入索引。根據所說內容（而不僅僅是標題）在整個媒體庫中進行搜尋。",
      s018: "對每個逐字稿進行全文搜尋",
      s019: "資料夾、標籤和團隊工作區",
      s020: "帶時間戳的評論和反應",
      s021: "品牌玩家頁面",
      s022: "自託管播放器。定產物牌、號召性用語和分析——這是您的程式碼。",
      s023: "自訂域和主題",
      s024: "觀看次數、觀看率、流失率",
      s025: "可嵌入任何網站",
      s026: "由代理支援的影片工作流程",
      s027: "向代理詢問有關您的庫的任何資訊，或將共用的 Clips 連結貼上到另一個代理中 - 它可以讀取文字紀錄，檢查帶時間戳的幀，讀取捕獲的主控台錯誤和錯誤背後的失敗請求，並從您的錄音中起草書面後續內容。",
      s028: "“從今天的站立會議中擷取行動項目”",
      s029: "“找到我描述發射計畫的聽寫”",
      s030: "“起草本次會議的後續電子郵件”",
      s031: "“閱讀此錯誤剪輯中的主控台錯誤並提出修復方案”",
      s032: "比較如何",
      s033: "螢幕錄製",
      s034: "是",
      s035: "No",
      s036: "瀏覽器偵錯捕獲（主控台+網路）",
      s037: "Calendar-同步會議紀錄",
      s038: "一鍵通聽寫",
      s039: "AI 摘要和行動項目",
      s040: "有限公司",
      s041: "完全代理：章節、動作、Q&A",
      s042: "代理編輯逐字稿和程式碼",
      s043: "可貼上代理媒體連結",
      s044: "僅逐字稿",
      s045: "記錄+截圖包",
      s046: "僅註解",
      s047: "僅文字",
      s048: "文字紀錄 + 帶時間戳的幀",
      s049: "資料所有權",
      s050: "供應商的儲存",
      s051: "供應商的雲端",
      s052: "你的資料，甚至應用程式的程式碼本身，都歸你所有。",
      s053: "定價",
      s054: "每使用者每月 $15-30",
      s055: "免費+付費等級",
      s056: "每使用者每月 $18-25",
      s057: "每使用者每月 $12-15",
      s058: "免費和開放原始碼",
      s059: "立即開始",
      s060: "選擇要擷取的內容，然後在 Clips 中開始錄製。",
      s062: "檢視所有範本",
      faq: {
        question1: "什麼是 Agent-Native Clips?",
        answer1:
          "Agent-Native Clips 是一款免費開源的螢幕錄製工具,用於向 AI 代理分享錯誤、意見回饋與操作示範。它會為你的 AI 代理提供一份錄製內容的逐字稿與帶時間戳記的圖片,而人們也可以觀看同一段錄製內容。",
        question2: "我可以把錄製內容分享給 Claude、ChatGPT 或 Cursor 嗎?",
        answer2:
          "Clips 會提供一個 AI 代理可讀取的連結,其中包含逐字稿與帶時間戳記的圖片。你的代理需要能夠開啟連結內容並讀取圖片,才能同時運用這兩者。部分聊天模式可以讀取逐字稿,但需要你另外上傳圖片。",
        question3: "錄製螢幕需要用到 Chrome 擴充功能嗎?",
        answer3:
          "不需要。你可以直接在 Clips 網頁應用程式中錄製。如果還想取得所示範分頁的控制台訊息與網路診斷資訊,再使用 Chrome 擴充功能即可。",
        question4: "AI 代理可以觀看我的螢幕錄製內容嗎?",
        answer4:
          "在 Clips 中,相容的 AI 代理可以透過逐字稿與帶時間戳記的圖片來理解你的錄製內容。它們使用的是文字和圖片,而不是播放影片,因此你可以針對發生的事情提問,或讓 AI 代理根據錄製內容執行工作。",
        question5: "誰可以存取一段分享的錄製內容?",
        answer5:
          "除非你的組織變更設定,否則錄製內容預設使用公開連結,任何取得連結的人都能存取。系統也提供私人與組織內存取選項,私人 Clip 可以透過臨時連結分享給代理,而不需要將錄製內容公開。",
      },
      quickStart: {
        recordingMode: "錄製模式",
        modeScreenCamera: "螢幕 + 攝影機",
        modeScreenOnly: "僅螢幕",
        modeCameraOnly: "僅攝影機",
        captureSource: "擷取來源",
        surfaceWindow: "視窗",
        surfaceBrowser: "瀏覽器分頁",
        surfaceScreen: "螢幕",
        audioSource: "音訊來源",
        defaultMicrophone: "預設麥克風",
        startRecording: "開始錄製",
        uploadVideo: "上傳影片",
        importLoom: "匯入 Loom",
      },
    },
    content: {
      s001: "Content 範本螢幕截圖",
      heroEyebrow: "Content",
      heroTitle: "和你的 AI 代理一起建立和整理工作",
      heroDescription:
        "Content 是一款免費開放原始碼的工作空間，用於文件、任務清單和資料庫，你和你的 AI 代理可以一起閱讀和更新。",
      heroCta: "整理你的工作",
      useCasesHeading: "用 Content 能做什麼？",
      useCasesBody:
        "處理一份草稿，追蹤待辦事項，或收集一項新請求所需的詳細資訊。",
      useCase1Title: "撰寫和審閱內容",
      useCase1Body:
        "請你的 AI 代理起草一個頁面、修改一段文字，或在你的寫作上留下評論。你可以選擇希望它如何幫忙。",
      useCase2Title: "和代理一起追蹤工作",
      useCase2Body:
        "把任務、狀態和下一步都記錄在一張共用表格裡。在推進專案的過程中，請連接的 AI 代理幫你更新它。",
      useCase3Title: "收集專案請求",
      useCase3Body:
        "為設計需求或其他團隊工作建立一張表格。為每個欄位寫明說明，這樣你的 AI 代理就能詢問缺少的細節。",
      keyFeaturesEyebrow: "核心功能",
      keyFeaturesHeading: "寫作、整理和協作所需的一切",
      feature1Title: "AI 寫作與審閱",
      feature1Body:
        "取得初稿，為選取的文字要求修改，或要求評論。你的 AI 代理直接在文件中工作。",
      feature2Title: "文件與巢狀頁面",
      feature2Body:
        "用標題、表格、圖片和程式碼區塊撰寫頁面。把相關文件歸入同一個專案，並透過標題和內容進行搜尋來尋找它們。",
      feature3Title: "資料庫與檢視",
      feature3Body:
        "以表格、看板或行事曆的方式整理工作。為負責人、日期和狀態新增欄位，每一列背後都是一份完整的文件。",
      feature4Title: "頁面與欄位說明",
      feature4Body:
        "描述一個頁面或資料庫欄位應該包含什麼內容，為你的 AI 代理提供關於所需資訊和格式的指引。",
      feature5Title: "連接的 AI 代理",
      feature5Body:
        "連接來自 Claude Code、Codex 或 Cursor 等工具的代理，讓它們與內建代理一起讀取和更新你的文件與資料庫。",
      feature6Title: "團隊協作",
      feature6Body:
        "一起編輯頁面，在段落上留下評論，並在討論串中回覆。與特定的人或你的組織共用，並選擇他們的存取權限。",
      finalCtaHeading: "把你的下一個專案帶進 Content",
      finalCtaBody: "從一份文件、一個任務清單，或你團隊已經在用的表格開始。",
      finalCtaButton: "整理你的工作",
      s002: "所有範本",
      s003: "為 MDX 開放原始碼 Obsidian",
      s004: "編輯本機 Markdown/MDX 檔案（如 Obsidian），生成豐富的互動式自訂塊，並使用了解您檔案的 AI 代理進行編寫。",
      s005: "試用",
      s006: "寫",
      s007: "適用於本機 Markdown/MDX 的豐富編輯器，包含格式、標題、程式碼塊和媒體。",
      s008: "使用 AI 進行最佳化",
      s009: "重寫、擴充功能、總結或改變任何選取的基調。",
      s010: "建置 MDX 塊",
      s011: "生成互動式元件並使其在檔案中保持可編輯狀態。",
      s012: "你需要的一切",
      s013: "完整的內容工作區 - 例如 Obsidian 對應 MDX，在需要時提供 Notion 式協作。",
      s014: "專案和檔案",
      s015: "使用嵌套檔案組織成專案。側邊欄樹導覽和搜尋。",
      s016: "品牌意識 AI",
      s017: "代理會學習您的聲音、風格指南和語氣。每個草稿聽起來都像你。",
      s018: "雙向 Notion 同步。從 Notion 匯入頁面，在本機編輯，然後推送更改。",
      s019: "本機 Markdown/MDX 檔案",
      s020: "像 Obsidian 一樣直接編輯儲存庫檔案，預覽更改，並在使用託管模式時將它們同步回來。",
      s021: "自訂 MDX 塊",
      s022: "生成互動式本機元件，將它們插入到 MDX 中，並從檔案 UI 中編輯它們的 props。",
      s023: "指令碼自動化",
      s024: "批量內容生成、交叉引用和發布管道。",
      s025: "自我提升",
      s026: "代理修改應用程式本身。需要新的工作流程嗎？就問吧。",
      s027: "寫在這裡，到處發布",
      s028: "透過指令碼連線到任何無頭 CMS。代理處理整個工作流程。",
      s029: "代理自主執行發布指令碼",
      s030: "Markdown、HTML 或您喜歡的任何格式",
      s031: "用於檔案優先工作流程的可選本機 Markdown/MDX 同步",
      s032: "編輯器中的草稿內容",
      s033: "“將此發布到 WordPress”",
      s034: "代理執行發布指令碼",
      s035: "Content 住在您的網站上",
      s036: "比較如何",
      s037: "編輯 UI",
      s038: "飽滿、堅硬",
      s039: "僅 Chat",
      s040: "齊全，可自訂",
      s041: "品牌知名度",
      s042: "每次對話",
      s043: "堅持不懈，訓練有素",
      s044: "本機 MDX 檔案",
      s045: "某些工具中的 Markdown",
      s046: "手動複製貼上",
      s047: "使用自訂塊直接編輯檔案",
      s048: "內容管理系統發布",
      s049: "單獨的步驟",
      s050: "整合工作流程",
      s051: "定制化",
      s052: "僅外掛",
      s053: "僅提示",
      s054: "完整來源程式碼",
      s055: "定價",
      s056: "每個座位",
      s057: "訂閱",
      s058: "免費和開放原始碼",
      s059: "幾分鐘內即可開始使用",
      s060: "帶上您的 MDX 檔案，生成互動式塊，然後開始使用 AI 進行寫作。",
      s061: "閱讀檔案",
      s062: "檢視所有範本",
      faq: {
        question1: "什麼是 Agent-Native Content？",
        answer1:
          "Agent-Native Content 是一款免費開放原始碼的文件、任務和資料庫工作空間。它將 AI 文件編輯器與結構化表格和共用頁面結合在一起，讓你和連接的 AI 代理可以一起閱讀和更新內容。",
        question2: "我可以在 Content 中使用自己的 AI 代理嗎？",
        answer2:
          "可以。Content 為 Claude Code、Codex、Cursor 等支援的工具提供 MCP 連線。連線並授權存取後，你的代理就能處理它能存取的文件和資料庫。你也可以使用 Content 內建的代理。",
        question3: "我可以請 AI 審閱我的文字而不重寫它嗎？",
        answer3:
          "可以。請你的 AI 代理在文件或段落上留下評論。你可以閱讀回饋並自己修改，也可以請代理來編輯文字。只要求評論並不需要把寫作工作交出去。",
        question4: "Content 能追蹤任務並收集團隊請求嗎？",
        answer4:
          "可以。建立一個資料庫，加入負責人、狀態、交付日期、下一步等欄位，並為每個欄位寫明應填寫的內容。這些說明會在建立或更新項目時指導你的 AI 代理，包括讓它詢問缺少的資訊。",
        question5: "我可以控制誰能編輯我的內容，並還原到較早的版本嗎？",
        answer5:
          "可以。新文件預設是私人的。你可以以檢視者、編輯者或管理員權限進行共用，並使用頁面版本記錄還原到較早的快照。還原快照會取代頁面目前的內容。",
      },
    },
    design: {
      s001: "Design 範本螢幕截圖",
      heroEyebrow: "Design",
      heroTitle: "用你的 AI 代理設計互動式原型",
      heroDescription:
        "Design 是一款免費開源的 AI 設計與原型工具，能建立符合品牌風格的頁面與產品介面，且你可以自己編輯設計。",
      heroCta: "免費設計",
      useCasesHeading: "用 Design 能做什麼？",
      useCasesBody:
        "在動手打造之前，先探索新的頁面、產品流程或介面。把簡報說明和重要細節告訴你的 AI 代理。",
      useCase1Title: "探索到達頁構想",
      useCase1Body:
        "把行銷活動或產品簡報變成到達頁原型。與團隊一起檢視訊息、版面與行動呼籲。",
      useCase2Title: "梳理產品流程",
      useCase2Body:
        "建立引導流程、註冊流程或結帳流程的原型。逐步檢視每個步驟，在投入實作前完善體驗。",
      useCase3Title: "設計儀表板與內部工具",
      useCase3Body:
        "把工作流程需求變成儀表板或管理介面。探索使用者將如何找到資訊並完成日常任務。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "設計、製作原型與分享所需的一切",
      feature1Title: "互動式原型",
      feature1Body:
        "描述你需要的頁面或流程。你的 AI 代理會建立含互動效果的 HTML 原型，讓你在預覽中試用。",
      feature2Title: "AI 與視覺化編輯",
      feature2Body:
        "使用視覺化控制項調整文字、間距與樣式，或請你的 AI 代理修改版面與互動效果。",
      feature3Title: "並列比較的設計變體",
      feature3Body:
        "請你的 AI 代理提供不同的設計方向。在畫布上比較它們，選定一個方向並持續完善。",
      feature4Title: "可重複使用的品牌樣式",
      feature4Body:
        "連結包含你的顏色、字體排印與樣式的設計系統。用它來指引整個專案中的新設計與修訂。",
      feature5Title: "設計審閱留言",
      feature5Body:
        "把意見回饋釘選在特定元素上，讓背景脈絡保持清楚。傳送留言給你的 AI 代理，一起處理這項變更。",
      feature6Title: "HTML 匯出與程式碼交接",
      feature6Body:
        "匯出設計檔案的 HTML 或 ZIP。把原型和背景脈絡交給開發人員或程式開發代理，讓他們接續實作。",
      finalCtaHeading: "開始你的下一個設計",
      finalCtaBody: "帶來一份簡報說明。探索各種可能性。完善細節。",
      finalCtaButton: "免費設計",
      s002: "描述",
      s003: "生成",
      s004: "精煉",
      s005: "所有範本",
      s006: "開放原始碼設計工作區",
      s007: "建立互動式設計與原型。使用熟悉的工具進行調整，或進行對話編輯。可匯出至任何地方。",
      s008: "設計點什麼",
      s009: "它是如何運作的",
      s010: "你需要的一切",
      s011: "一個原型工作室，有一個代理來編寫和完善來源程式碼。",
      s012: "完整的 HTML 原型",
      s013: "生成獨立的 Alpine/Tailwind HTML，在預覽 iframe 中渲染並可以直接匯出。",
      s014: "變體生成",
      s015: "從多個方向入手，在應用程式中進行比較，不斷完善最強的設計。",
      s016: "調整控制",
      s017: "在代理處理較大的結構和副本更改時，直觀地調整常見的設計變數。",
      s018: "對話編輯",
      s019: "“使標題更大膽”、“嘗試更溫暖的調色板”、“新增 CTA 按鈕”。代理更新底層 HTML。",
      s020: "Design 系統",
      s021: "儲存可重複使用的設計系統偏好設定，以便新一代更接近您的產品語言。",
      s022: "匯出到任何地方",
      s023: "當您準備好共用或移交時，從產生的原型中匯出 HTML、ZIP 或 PDF。",
      s024: "來源優先預覽",
      s025: "預覽是從代理編輯和匯出使用的相同 HTML 渲染的，因此概念和切換之間的轉換較少。",
      s026: "生成原型的 iframe 預覽",
      s027: "可匯出的 HTML、ZIP 和 PDF 工件",
      s028: "對話細化",
      s029: "代理編輯原型來源。簡單的英語說明會改變文案、布局、顏色、間距和互動。",
      s030: "“讓這看起來更進階”",
      s031: "“嘗試更深的調色板”",
      s032: "“讓英雄布局更具編輯性”",
      s033: "“生成這個的三個變體”",
      s034: "比較如何",
      s035: "靜態模型工具",
      s036: "一次性發電機",
      s037: "視覺化編輯器",
      s038: "視覺優先",
      s039: "提示優先",
      s040: "代理+預覽+程式碼",
      s041: "AI 一代",
      s042: "限制/外掛",
      s043: "一鍵提示",
      s044: "迭代式、對話式",
      s045: "可編輯的輸出",
      s046: "工具原生檔案",
      s047: "經常靜態",
      s048: "完成 HTML/CSS/JS",
      s049: "定制化",
      s050: "僅外掛",
      s051: "僅提示",
      s052: "完整來源程式碼",
      s053: "定價",
      s054: "每席每月 $15 起",
      s055: "每幅圖片的學分",
      s056: "免費和開放原始碼",
      s057: "幾分鐘內即可開始使用",
      s058: "從範本開始並使用編輯來源的代理生成互動式原型。",
      s059: "閱讀檔案",
      s060: "檢視所有範本",
      s061: "100% 免費、開放原始碼且可自訂。",
      faq: {
        question1: "什麼是 Agent-Native Design？",
        answer1:
          "Agent-Native Design 是一款免費開源的 AI 設計與原型工具。用 AI 代理建立互動式 HTML 原型，套用你的品牌風格，並透過視覺化控制項或聊天來完善設計。分享成果以取得意見回饋，或匯出供開發使用。",
        question2: "AI 產生設計之後，我可以編輯嗎？",
        answer2:
          "可以。使用視覺化控制項調整文字、間距與樣式，或請 AI 代理修改設計。你可以比較不同方向，並持續完善你選定的方案。",
        question3: "我能使用自己的設計系統嗎？",
        answer3:
          "可以。連結一個設計系統來指引顏色、字體排印、樣式與品牌規範。你可以在多個設計中重複使用它，並作為 AI 代理進行修改時的參考背景。",
        question4: "我能處理來自 Figma 的設計嗎？",
        answer4:
          "可以。Design 支援 Figma 匯入流程，並提供專用的 Figma 適用 SVG 匯出功能。轉移設計後，請檢查字型、版面與可編輯元素，因為相容性取決於來源與匯出格式。",
        question5: "我能匯出什麼，這是一個完成的應用程式嗎？",
        answer5:
          "可以匯出設計檔案的 HTML 或 ZIP，或為程式開發代理準備交接內容。原型提供了開發的起點；應用程式邏輯、整合、測試與部署仍需要實作與審查。HTML 匯出檔可能會使用外部執行階段資源。",
      },
    },
    dispatch: {
      s001: "Dispatch 範本螢幕截圖",
      heroEyebrow: "Dispatch",
      heroTitle: "在同一個地方協調你的 AI 代理",
      heroDescription:
        "Dispatch 是一款免費的開源 AI 代理協調應用程式，用於將工作委派給已連線的 Agent-Native 應用程式、排程週期性工作，並管理共用連線。",
      heroCta: "委派一項任務",
      useCasesHeading: "你能用 Dispatch 做什麼？",
      useCasesBody:
        "向已連線的應用程式尋求協助、設定定期更新，或調查需要留意的代理執行狀況。",
      useCase1Title: "在單一對話中委派工作",
      useCase1Body:
        "要求取得指標摘要或草擬回覆。Dispatch 會將請求轉交給已連線的 Analytics 或 Mail 代理，並傳回結果。",
      useCase2Title: "設定週期性團隊更新",
      useCase2Body:
        "為已連線的應用程式排程每日指標摘要或每週彙整。選擇結果應送達的已設定頻道或收件匣。",
      useCase3Title: "調查代理活動",
      useCase3Body:
        "查看某項工作的上次執行狀況及任何錯誤。運用可用的對話串與監控詳情，調查工作流程需要留意時發生了什麼事。",
      keyFeaturesEyebrow: "核心功能",
      keyFeaturesHeading: "委派、排程與監控所需的一切",
      feature1Title: "跨應用程式委派",
      feature1Body:
        "將請求傳送給能處理該工作的已連線應用程式。每個應用程式都使用自己的代理、操作與資料來回應。",
      feature2Title: "訊息連線",
      feature2Body:
        "連接 Slack 或 Telegram 等頻道以傳送請求及接收回覆。連結身分，讓 Dispatch 知道是哪位工作區使用者在詢問。",
      feature3Title: "排程工作",
      feature3Body:
        "為週期性工作設定排程。查看工作是否已啟用、上次執行時間、下次執行時間，以及任何記錄的錯誤。",
      feature4Title: "已儲存的傳送目的地",
      feature4Body:
        "將 Slack 頻道、Telegram 對話或電子郵件地址儲存為傳送目標。可重複用於排程結果，並檢查傳送狀態。",
      feature5Title: "共用整合",
      feature5Body:
        "設定一次服務供應商連線，並授予需要它的應用程式存取權限。在 Dispatch 中管理共用連線與應用程式存取權限。",
      feature6Title: "工作區變更核准",
      feature6Body:
        "要求另一位管理員審核 Dispatch 對共用資源與設定所做的變更。在團隊工作區中審核待處理請求並核准或拒絕。",
      finalCtaHeading: "從一項已連線的工作開始",
      finalCtaBody: "選擇你需要的應用程式，讓 Dispatch 協調這項工作。",
      finalCtaButton: "委派一項任務",
      s002: "+ Telegram 支援",
      s003: "代理間",
      s004: "記憶",
      s005: "週期工作",
      s006: "所有範本",
      s007: "您的代理的大本營",
      s008: "透過 Slack、Telegram 或任何訊息服務與您的代理交談，它會路由到您的其他應用程式。作業、記憶、核准和 A2A 授權 — 全部集中在一處。",
      s009: "試用",
      s010: "你能做什麼",
      s011: "Dispatch 是整個 Agent-Native 堆堆疊的面向訊息服務的前門。",
      s012: "Bidirectional messaging with thread context, Block Kit replies, and inline approvals.從任何地方通話。",
      s013: "Dispatch 透過 A2A 協議將工作路由到其他 Agent-Native 應用程式。 Mail、幻燈片、設計——所有這些都可以透過一次聊天來實現。",
      s014: "經常性工作",
      s015: "Schedule the agent to run on a cron — daily standups, weekly digests, hourly checks.結果會出現在您的訊息服務中。",
      s016: "核准",
      s017: "在 Slack 中控制一鍵核准背後的敏感操作。設定每個操作：傳送電子郵件、發布更新、執行自動化。",
      s018: "持久代理記憶",
      s019: "Dispatch 記住跨對話、對話串和通道的脈絡。告訴它一次你的偏好——它就會把它們帶出去。",
      s020: "從每次對話中自動捕獲學習內容",
      s021: "每個使用者、每個組織和全域記憶範圍",
      s022: "檢查並編輯代理記住的內容",
      s023: "跨應用路由",
      s024: "Dispatch 是樞紐。連線其他 Agent-Native 應用程式，每個請求都會路由到可以完成該工作的代理。",
      s025: "“向設計團隊傳送簡報” → Slides 代理",
      s026: "“回覆最新銷售郵件”→Mail代理",
      s027: "“總結本季度的事件” → Analytics 代理",
      s028: "隨時隨地與您的代理交談",
      s029: "7 AM 在 Slack 上私信您的代理，在火車上從 Telegram 進行跟進，獲得 Block Kit 回覆，其中包含“開啟對話串”按鈕以跳入完整對話。",
      s030: "“明天我的行事曆上有什麼？”",
      s031: "“為 Monday 全員建立一套簡報”",
      s032: "“每個工作日 9 AM 舉行早間站立會議”",
      s033: "“部署完成時告訴我”",
      s034: "比較如何",
      s035: "已關閉 AI 助理",
      s036: "跨應用路由",
      s037: "每個機器人",
      s038: "單品",
      s039: "供應商定義",
      s040: "持久、有範圍、可檢查",
      s041: "自訂程式碼",
      s042: "有限公司",
      s043: "定制化",
      s044: "SDK 管道",
      s045: "關閉",
      s046: "完整來源程式碼",
      s047: "定價",
      s048: "每個應用程式費用",
      s049: "每席每月 $20 起",
      s050: "免費和開放原始碼",
      s051: "幾分鐘內即可開始使用",
      s052: "從範本開始，連線 Slack 或 Telegram，並將您的代理放入每個對話中。",
      s053: "閱讀檔案",
      s054: "檢視所有範本",
      faq: {
        question1: "什麼是 Agent-Native Dispatch？",
        answer1:
          "Agent-Native Dispatch 是一款專為 Agent-Native 工作區設計的免費開源 AI 代理協調應用程式。它能協調跨已連線應用程式的請求、接收來自受支援頻道的訊息、排程週期性工作，並管理共用整合。",
        question2: "Dispatch 可以搭配哪些應用程式使用？",
        answer2:
          "Dispatch 會將工作委派給已連線且在你的工作區中可用的應用程式，例如 Analytics 或 Mail。每個應用程式各自處理自己的工作與資料。在請 Dispatch 使用這些應用程式之前，請先設定好相關連線與授權。",
        question3: "我可以透過 Slack 或 Telegram 使用 Dispatch 嗎？",
        answer3:
          "可以。視需要設定訊息頻道，並將你的身分連結到工作區帳戶。Dispatch 可以透過該頻道接收請求並傳回結果。連結某個頻道並不會自動讓每位傳送者都取得每個應用程式的存取權限。",
        question4: "代理可以按排程執行工作嗎？",
        answer4:
          "可以。設定一項週期性工作，並視需要為其結果設定傳送目的地。Dispatch 會顯示工作的上次執行、下次執行與錯誤狀態，方便你檢查工作是否成功執行。",
        question5: "Dispatch 的核准是否涵蓋代理所做的一切？",
        answer5:
          "不是。在團隊工作區中，Dispatch 可以要求審核其對共用資源與設定所做的變更。已連線應用程式內部的操作（例如傳送電子郵件）遵循這些應用程式自身的控管機制。Dispatch 的核准佇列並非針對每一次代理操作的通用關卡。",
      },
    },
    forms: {
      s001: "Forms 範本螢幕截圖",
      heroEyebrow: "Forms",
      heroTitle: "用你的 AI 代理建立表單",
      heroDescription:
        "Forms 是一款免費開放原始碼的 AI 表單建立工具，可用來建立問卷、報名表和申請表，問題可以自己編輯，回覆也能請 AI 代理幫忙分析。",
      heroCta: "建立表單",
      useCasesHeading: "用 Forms 能做什麼？",
      useCasesBody:
        "收集顧客意見、為活動登記參加者，或收集團隊處理請求所需的資訊。",
      useCase1Title: "收集顧客意見",
      useCase1Body:
        "用評分、單選/複選題和文字回答了解顧客體驗，讓 AI 代理幫你彙整收到的意見。",
      useCase2Title: "收集報名與註冊資訊",
      useCase2Body:
        "為網路研討會、活動或產品候補名單建立表單，收集聯絡方式和偏好，之後檢視或匯出提交內容。",
      useCase3Title: "收集專案需求",
      useCase3Body:
        "為設計需求、專案簡述或內部支援提供表單，詢問截止日期、需求等團隊所需的細節。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "建立、分享與審閱所需的一切",
      feature1Title: "AI 表單產生",
      feature1Body:
        "描述你想收集的內容，AI 代理就會建立表單。也可以請它新增問題或修改現有欄位。",
      feature2Title: "視覺化欄位編輯",
      feature2Body:
        "自行編輯標籤、選項、必填欄位和問題順序，選擇文字、電子郵件、複選、日期、評分、量表等欄位類型。",
      feature3Title: "條件式問題",
      feature3Body:
        "當先前的回答符合某條規則時顯示後續問題，例如有人選擇「其他」時詢問更多細節。",
      feature4Title: "公開表單連結",
      feature4Body:
        "發布表單並分享連結。設定完成訊息或跳轉網址，在停止接受回覆時關閉表單。",
      feature5Title: "回覆洞察與匯出",
      feature5Body:
        "在表格中檢視提交內容，或讓 AI 代理彙整趨勢。也可以將回覆表格下載為 CSV。",
      feature6Title: "提交整合",
      feature6Body:
        "設定將結果傳送到 Slack、Discord、Google Sheets 或 Webhook。新回覆會送到你為該表單設定的目的地。",
      finalCtaHeading: "建立你的下一份表單",
      finalCtaBody: "告訴你的 AI 代理你想收集什麼。",
      finalCtaButton: "建立表單",
      s002: "描述",
      s003: "生成",
      s004: "路由",
      s005: "所有範本",
      s006Primary: "Typeform 和 Google Forms 的",
      s006Secondary: "開放原始碼 AI 替代方案",
      s007: "根據提示產生完整表單，以對話方式最佳化欄位，並將提交路由到 Slack、Discord、Google Sheets 或 Webhook。擁有您的資料和工作流程——無需按回覆付費。",
      s008: "試用",
      s009: "它是如何運作的",
      s010: "你需要的一切",
      s011: "內建 AI 的完整表單生成器。",
      s012: "所有欄位型別",
      s013: "文字、電子郵件、數字、長文字、選取、多選、核取方塊、單選、日期、評級和比例。",
      s014: "視野編輯",
      s015: "在編輯器中或透過詢問代理來更新標籤、預留位置、選項、所需狀態和欄位順序。",
      s016: "定制造型",
      s017: "匹配您的品牌——顏色、字型、布局。或者只是要求代理“讓它看起來像我們的行銷網站”。",
      s018: "提交整合",
      s019: "當每個回應到達時，將結構化提交傳送到 Slack、Discord、Google Sheets 或 Webhook。",
      s020: "公開共用頁面",
      s021: "每個表單都有一個帶有完整 SEO 的公開 URL。嵌入任何網站，或託管在您自己的域上。",
      s022: "提交儀表板",
      s023: "可排序的表、過濾器、CSV 匯出和每次提交的詳細檢視。所有資料都儲存在您的 SQL 資料庫中。",
      s024: "視覺+對話編輯",
      s025: "拖動欄位、編輯標籤、設定驗證。或者僅描述更改，然後代理更新相同的表單架構。",
      s026: "拖放欄位重新排序",
      s027: "與編輯器一起即時預覽",
      s028: "具有完整歷史紀錄的復原/重做",
      s029: "工作階段形式建置",
      s030: "跳過逐個領域的苦差事。描述一次形式，然後用通俗易懂的語言進行完善。",
      s031: "“建立工作申請表”",
      s032: "“新增所需的經驗層級下拉選單”",
      s033: "“將電子郵件欄位設為必填”",
      s034: "“將每個提交內容發布到 Slack”",
      s035: "比較如何",
      s036: "AI 表單生成器",
      s037: "視覺化編輯器",
      s038: "是的，範本綁定",
      s039: "有限/無",
      s040: "視覺+代理+程式碼",
      s041: "AI 一代",
      s042: "無/基本",
      s043: "一擊，僵硬",
      s044: "迭代式、對話式",
      s045: "提交整合",
      s046: "手冊",
      s047: "有限公司",
      s048: "資料所有權",
      s049: "供應商的伺服器",
      s050: "供應商託管",
      s051: "您的 SQL 資料庫",
      s052: "定價",
      s053: "每次回覆費用",
      s054: "訂閱",
      s055: "免費和開放原始碼",
      s056: "幾分鐘內即可開始使用",
      s057: "從範本開始並收集您完全擁有的提交內容。",
      s058: "閱讀檔案",
      s059: "檢視所有範本",
      faq: {
        question1: "什麼是 Agent-Native Forms？",
        answer1:
          "Agent-Native Forms 是一款免費開放原始碼的 AI 表單建立工具。用 AI 代理建立表單和問卷，以視覺化方式編輯欄位，發布公開連結，並在同一個應用程式中檢視或分析回覆。",
        question2: "AI 建立表單後我還能編輯嗎？",
        answer2:
          "可以。你可以在視覺化編輯器中修改問題、標籤、選項、必填欄位和欄位順序，也可以請 AI 代理幫你修改。兩種方式更新的都是同一份表單。你還可以根據先前的回答新增條件問題。",
        question3: "填寫我的表單需要帳號嗎？",
        answer3:
          "不需要。任何擁有已發布表單公開連結的人都可以在沒有帳號的情況下送出回覆。草稿狀態的表單不會公開，已關閉的表單不再接受新回覆。",
        question4: "我可以收集匿名意見嗎？",
        answer4:
          "可以。開啟匿名模式後會省略提交者身分和來源中繼資料。如果希望回覆完全匿名，也可以不設定詢問姓名、電子郵件等可識別身分資訊的問題。",
        question5: "我可以把回覆傳送到 Google Sheets 或 Slack 嗎？",
        answer5:
          "可以，為表單設定好目的地後即可。Slack 和 Discord 使用 Webhook URL。Google Sheets 需要一個已部署、能接收提交內容的 Google Apps Script 端點；只有試算表連結是無法運作的。你也可以使用 Webhook，或將回覆匯出為 CSV。代理匯出所有回覆為 CSV 或 JSON 需要已連接的檔案儲存空間。",
      },
    },
    mail: {
      faq: {
        question1: "什麼是 Agent-Native Mail？",
        answer1:
          "Agent-Native Mail 範本免費且開放原始碼。它是一款針對 Gmail 的郵件用戶端，內建 AI 郵件助理。你可以閱讀和搜尋郵件、彙整對話、草擬回覆，並透過收件匣或你的 AI 代理整理郵件。",
        question2: "Mail 能配合我現有的 Gmail 帳號使用嗎？",
        answer2:
          "可以。連接你現有的 Gmail 帳號，即可透過 Mail 收發郵件。你可以連接多個 Gmail 帳號並同時搜尋所有帳號。Mail 不會提供新的電子郵件地址，目前也只支援 Gmail，暫不支援 Outlook 或其他郵件服務商。",
        question3: "AI 代理會在未經我同意的情況下寄送郵件嗎？",
        answer3:
          "當你在對話中要求 AI 代理寄送郵件時，需要你的核准。由自動化觸發的寄送同樣需要核准，除非你在 Mail 設定中明確啟用自動寄送。寄送前你都可以檢視並編輯草稿。",
        question4: "AI 能自動整理我的收件匣嗎？",
        answer4:
          "可以。用自然語言建立規則，為收到的郵件加上標籤、封存、加星號或標示為已讀。Mail 也支援依寄件者或主旨等條件運作的原生 Gmail 篩選器。Gmail 篩選器在 Gmail 中執行，即使關閉 Mail 也會持續生效。",
        question5: "同事能替我準備一封郵件供我審核嗎？",
        answer5:
          "可以。同事可以請求產生一份草稿，出現在你的審核佇列中。開啟它、編輯內容，準備好後再寄送。提出請求的人無法代替你寄送；由草稿的擁有者或組織管理員來控制寄送。",
      },
      s001: "Mail 範本螢幕截圖",
      heroEyebrow: "Mail",
      heroTitle: "用 Jev 掌控你的收件匣",
      heroDescription:
        "用日常語言告訴 Jev 哪些郵件重要。它會保留真人撰寫的 GitHub 留言，將主管的郵件排在前面，清除機器人通知，並根據你的修正持續學習。",
      heroCta: "管理你的收件匣",
      mobileArchiveToast: "已封存 1,167 則機器人通知 · 保留 4 則 PR 留言",
      useCasesHeading: "由 Jev 驅動的智慧收件匣",
      useCasesBody:
        "用日常語言設定規則。Jev 會優先處理重要聯絡人與對話、套用合適標籤，並在重複郵件送達時自動封存。",
      useCase1Title: "保留真人回覆，封存機器人通知",
      useCase1Body:
        "告訴 Jev 什麼最重要：將 GitHub 人工 PR 留言保留在 Product，封存機器人通知，並將主管的郵件移到 Important。用提示調整規則，也能透過回饋改善垃圾郵件篩選。",
      useCase2Title: "為每封郵件自動加上合適標籤",
      useCase2Body:
        "Jev 根據對話含義而不只是關鍵字分類，讓客戶備註、收據和研究郵件都能放在正確的位置。",
      useCase3Title: "自動化日常工作",
      useCase3Body:
        "設定規則以在背景標記或存檔新郵件，然後隨時查看運行歷史記錄。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "閱讀、撰寫與整理郵件所需的一切",
      feature1Title: "優先排序",
      feature1Body:
        "依緊急程度和上下文對傳入線程進行排名，以便截止日期和等待回應的人員排在首位。",
      feature2Title: "上下文 AI 標籤",
      feature2Body:
        "根據對話內容對郵件進行分類，然後在收到類似郵件時進行分組。",
      feature3Title: "代理驅動的收件匣",
      feature3Body:
        "請客服人員從您正在查看的收件匣中搜尋、總結、標記、存檔、加註星標或準備回覆。",
      feature4Title: "後台自動化",
      feature4Body: "對傳入郵件套用簡單語言規則並檢查郵件已採取的動作。",
      feature5Title: "發送前檢查",
      feature5Body:
        "讓客服人員起草或修改回复，然後在回复離開您的收件匣之前對其進行審核和編輯。",
      feature6Title: "越用越聰明的垃圾郵件篩選",
      feature6Body:
        "將誤判的郵件標記為需要，或回報不想要的郵件。Jev 會從每次修正中學習，並將規則套用到類似郵件。",
      finalCtaHeading: "從下一封郵件開始",
      finalCtaBody: "開啟一段對話，讓你的 AI 代理給你一份摘要或回覆草稿。",
      finalCtaButton: "管理你的收件匣",
      s002: "鍵盤優先",
      s003: "收件箱分類",
      s004: "意見",
      s005: "可自訂",
      s006: "所有範本",
      s007Primary: "Superhuman 和 Gmail 的",
      s007Secondary: "開放原始碼替代方案",
      s008: "試用",
      s009: "託管示範使用 Agent-Native 的共用 Google 應用程式進行 Gmail 存取，因此 Google 可能會要求您確認後再繼續。在本機執行以使用您自己的 Google OAuth 用戶端。",
      s010: "你能做什麼",
      s011: "將電子郵件用戶端替換為您完全擁有的 AI 驅動的收件箱所需的一切。",
      s012: "鍵盤快速鍵",
      s013: "AI 分類",
      s014: "代理會讀取您的收件箱、顯示重要內容、起草回覆並自動處理日常電子郵件。設定自動標記和自動封存的自動化。",
      s015: "智慧搜尋",
      s016: "在整個收件箱中進行自然語言搜尋。 “上週關於預算的電子郵件”就有效了。",
      s017: "自我提升",
      s018: "代理修改應用程式本身。需要自訂資料夾、過濾器或自動化？就問吧。",
      s019: "AI-支援收件箱管理",
      s020: "讓代理完成繁重的工作——根據自然語言指令進行分類、標籤、存檔和草擬回應。",
      s021: "自動標記、優先排序、自動封存規則",
      s022: "AI-起草一般訊息的回覆",
      s023: "主題摘要和行動項目",
      s024: "鍵盤優先合成",
      s025: "以思考的速度撰寫和傳送電子郵件。全鍵盤導覽、Notion 式快速鍵和 AI 輔助繪圖。",
      s026: "多個草稿分頁可同時撰寫多封電子郵件",
      s027: "AI 將短草稿擴充功能為完整的電子郵件",
      s028: "稍後傳送、暫停和後續提醒",
      s029: "由代理支援的電子郵件工作流程",
      s030: "代理透過自然語言閱讀、起草和組織您的電子郵件。每個工作流程都是一個可以檢查和擴充功能的指令碼。",
      s031: "“總結本週我未讀的電子郵件”",
      s032: "“起草對投資者更新帖子的回覆”",
      s033: "“存檔 7 天以上的所有新聞通訊”",
      s034: "“尋找所有等待我回覆的電子郵件”",
      s035: "比較如何",
      s036: "鍵盤快速鍵",
      s037: "基礎",
      s038: "優秀",
      s039: "完全可自訂",
      s040: "AI 援助",
      s041: "智慧撰寫",
      s042: "AI 回覆",
      s043: "全程代理：分類、起草、自動化",
      s044: "定制化",
      s045: "僅設定",
      s046: "僅主題",
      s047: "完整來源程式碼",
      s048: "資料所有權",
      s049: "Google 的伺服器",
      s050: "供應商託管",
      s051: "您擁有程式碼",
      s052: "定價",
      s053: "免費/工作空間",
      s054: "每個使用者 $30/月",
      s055: "免費和開放原始碼",
      s056: "幾分鐘內即可開始使用",
      s057: "從範本開始，連線您的電子郵件提供者，然後開始使用 AI 管理您的收件箱。",
      s058: "閱讀檔案",
      s059: "檢視所有範本",
      s060: "託管示範說明",
    },
    plan: {
      faq: {
        question1: "什麼是 Agent-Native Plans？",
        answer1:
          "Agent-Native Plans 是一款專為 AI 編碼代理打造的免費開源視覺規劃工具。你可以透過圖表、線框圖、帶註解的程式碼和留言審閱實作計畫，也可以為已完成的變更產生視覺化回顧。",
        question2: "如何在我的編碼代理中使用 Plans？",
        answer2:
          "使用 `npx @agent-native/core@latest skills add visual-plan` 安裝規劃技能與連接器，然後完成你所用用戶端的驗證步驟。安裝指南涵蓋 Claude Code、Codex 等用戶端。使用 `/visual-plan` 請你的代理提供視覺化實作計畫。",
        question3: "我的代理可以根據我的留言修訂計畫嗎？",
        answer3:
          "可以。在文字上留言，或將留言釘選到視覺元素上，然後請你的代理閱讀並處理這些意見回饋。它可以更新計畫並回覆審閱討論串。這能輔助你的審閱流程，但不會自動阻止代理修改程式碼。",
        question4: "我可以用 Plans 審閱已經寫好的程式碼嗎？",
        answer4:
          "可以。對 pull request、commit、分支或差異使用 `/visual-recap`，即可取得該變更的視覺化說明。你可以依據這份回顧，進一步審閱實際的程式碼和測試。",
        question5: "計畫儲存在哪裡？我可以分享嗎？",
        answer5:
          "預設安裝會將你的代理連接到託管的 Plans 應用程式。新建立的託管計畫在你分享之前都是私人的。團隊成員可以在瀏覽器中審閱已分享的計畫；留言則需要帳號。你也可以依照設定指南改用本機工作流程。",
      },
      s001: "Plans 應用程式截圖",
      heroEyebrow: "Plans",
      heroTitle: "看看你的 AI 編碼代理打算建置什麼",
      heroDescription:
        "Plans 是一款免費開源的視覺規劃工具，讓你透過圖表、線框圖和帶註解的程式碼，審閱編碼代理的做法、提供意見回饋，並理解程式碼變更。",
      heroCta: "視覺化規劃",
      useCasesHeading: "用 Plans 能做什麼？",
      useCasesBody:
        "與你的 AI 編碼代理一起審閱實作方式、討論介面設計，或理解已完成的變更。",
      useCase1Title: "在實作前審閱架構",
      useCase1Body:
        "請你的編碼代理為提議的功能或重構繪製圖表。在它開始修改程式碼前，先確認資料流、相依關係和失敗路徑。",
      useCase2Title: "討論介面變更",
      useCase2Body:
        "與你的編碼代理一起審閱提議的畫面和使用者流程。指出缺少的狀態或互動，並請它修訂計畫。",
      useCase3Title: "理解已完成的程式碼變更",
      useCase3Body:
        "請你的編碼代理針對 pull request、commit 或分支產生視覺化回顧。審閱行為變更和受影響的檔案。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "視覺化、審閱與討論所需的一切",
      feature1Title: "架構圖表",
      feature1Body:
        "在計畫中呈現請求流程、系統關係和資料模型。當做法改變時，請你的 AI 編碼代理更新圖表。",
      feature2Title: "線框圖與原型",
      feature2Body:
        "在實作計畫旁審閱畫面版面配置和互動式原型選項。在請代理開始建置前，先針對提議的介面提供意見回饋。",
      feature3Title: "帶註解的程式碼導覽",
      feature3Body:
        "閱讀附有逐行註解和變更說明的原始檔案。透過檔案樹了解提議的工作在程式碼庫中的位置。",
      feature4Title: "留言與註解",
      feature4Body:
        "在文字上留言，或將意見回饋釘選到視覺元素中的特定位置。把問題直接提給你的代理或團隊成員。",
      feature5Title: "視覺化程式碼回顧",
      feature5Body:
        "使用 `/visual-recap` 把現有的 pull request、commit、分支或差異，轉換成附有圖表和變更說明的導覽。",
      feature6Title: "分享與匯出",
      feature6Body:
        "分享計畫讓團隊成員在瀏覽器中審閱。需要獨立副本時，可匯出為 HTML、Markdown、JSON 或 MDX。",
      finalCtaHeading: "以視覺化方式審閱你的下一項編碼任務",
      finalCtaBody: "請你的代理提供計畫，然後一起討論細節。",
      finalCtaButton: "視覺化規劃",
    },
    slides: {
      s001: "Slides 範本螢幕截圖",
      heroEyebrow: "Slides",
      heroTitle: "用你的 AI 代理建立簡報",
      heroDescription:
        "Slides 是一款免費開源的 AI 簡報製作工具，能根據你的想法和素材建立符合品牌風格的簡報，並且你可以自己編輯投影片。",
      heroCta: "建立一份 PPT",
      useCasesHeading: "用 Slides 能做什麼？",
      useCasesBody:
        "準備一次提案，展示一份計畫，或分享一次業務更新。把素材和目標受眾告訴你的 AI 代理。",
      useCase1Title: "建立業務與提案簡報",
      useCase1Body:
        "把你的產品說明變成一份給潛在客戶或投資人的簡報。依照受眾調整敘事方式。",
      useCase2Title: "展示計畫與策略",
      useCase2Body:
        "把策略簡報或啟動計畫交給你的 AI 代理，請它整理成能說明方向和後續步驟的投影片。",
      useCase3Title: "分享業務更新",
      useCase3Body:
        "把專案記錄或績效報告變成一份簡報，呈現進度、說明結果並凸顯需要留意的事項。",
      keyFeaturesEyebrow: "主要功能",
      keyFeaturesHeading: "建立、編輯與簡報所需的一切",
      feature1Title: "AI 簡報生成",
      feature1Body:
        "從一段提示、一份文件或一份參考簡報開始。把主題和受眾告訴你的 AI 代理，讓它據此建立簡報。",
      feature2Title: "AI 與視覺化編輯",
      feature2Body:
        "選取文字讓你的 AI 代理修改，或直接在投影片上自行編輯文字、版面和樣式。",
      feature3Title: "可重複使用的品牌樣式",
      feature3Body:
        "把你的顏色、字型和標誌儲存到設計系統中。套用到多份簡報，讓簡報始終符合你的品牌。",
      feature4Title: "圖片與標誌",
      feature4Body:
        "請你的 AI 代理產生圖片、尋找照片，或搜尋公司標誌，用在你的投影片中。",
      feature5Title: "團隊協作",
      feature5Body:
        "與團隊成員一起製作簡報，在特定投影片留下留言，並在需要時還原到先前版本。",
      feature6Title: "簡報與匯出",
      feature6Body:
        "全螢幕簡報並顯示演講者備忘稿，分享檢視連結，或將簡報匯出為 PowerPoint 檔案。",
      finalCtaHeading: "開始你的下一份簡報",
      finalCtaBody: "帶來一個想法、一份簡報說明，或一份現有的簡報。",
      finalCtaButton: "建立一份 PPT",
      s002: "描述",
      s003: "生成",
      s004: "精煉",
      s005: "所有範本",
      s006Primary: "由你的 AI 代理生成的簡報。",
      s006Secondary: "符合品牌，可自由編輯",
      s007: "用你的 AI 代理產生符合品牌風格的簡報，然後自己編輯投影片並匯出到任何地方。",
      s008: "試用",
      s009: "它是如何運作的",
      s010: "你需要的一切",
      s011: "內建 AI 的完整示範工作室。",
      s012: "預設幻燈片版型",
      s013: "使用我們的入門幻燈片範本。也可以建立並重複使用你自己的範本。",
      s014: "視覺+程式碼編輯",
      s015: "點選可編輯樣式，雙擊可編輯文字。切換到原始 HTML 以實現完全控制。",
      s016: "無縫圖片生成",
      s017: "參考風格與品牌規範。從 Gemini AI 產生的多個方案中挑選。",
      s018: "標誌和圖片搜尋",
      s019: "透過 Logo.dev 或 Brandfetch 搜尋公司徽標。 Google 庫存照片圖片。",
      s020: "拖放重新排序",
      s021: "對側欄中的幻燈片重新排序。使用懸停操作複製或刪除。",
      s022: "簡報模式",
      s023: "全螢幕顯示鍵盤導覽、自動隱藏控制項和演講者備註。",
      s024: "分享與協作",
      s025: "生成用於唯讀簡報存取的共用連結。帶有標記條目的完整復原/重做歷史紀錄。",
      s026: "共用具有唯讀存取權限的連結",
      s027: "Cmd+Z 具有完整歷史紀錄的復原/重做",
      s028: "導覽至歷史上的任意點",
      s029: "對話細化",
      s030: "代理直接編輯幻燈片，UI 透過輪詢同步重新整理。",
      s031: "“把標題放大一點”",
      s032: "“在幻燈片 3 上新增圖表”",
      s033: "“將配色方案更改為藍色”",
      s034: "“為幻燈片 5 新增演講者註解”",
      s035: "比較如何",
      s036: "AI 幻燈片生成器",
      s037: "視覺化編輯器",
      s038: "是的，範本綁定",
      s039: "有限/無",
      s040: "視覺+程式碼+代理",
      s041: "AI 一代",
      s042: "基本/無",
      s043: "一擊，僵硬",
      s044: "迭代式、對話式",
      s045: "圖片生成",
      s046: "基礎",
      s047: "定制化",
      s048: "僅主題",
      s049: "僅提示",
      s050: "完整來源程式碼",
      s051: "定價",
      s052: "免費/每個座位",
      s053: "訂閱",
      s054: "免費和開放原始碼",
      s055: "立即建立一份簡報",
      s056: "選擇你的設計偏好和提示詞即可開始。永遠免費。",
      s057: "閱讀檔案",
      s058: "檢視所有範本",
      faq: {
        question1: "什麼是 Agent-Native Slides？",
        answer1:
          "Agent-Native Slides 是一款免費開源的 AI 簡報製作工具。用 AI 代理根據你的想法和素材建立符合品牌風格的簡報，然後自己編輯投影片、進行簡報，或匯出為 PowerPoint。",
        question2: "AI 產生後我還能編輯投影片嗎？",
        answer2:
          "可以。直接在視覺化編輯器中編輯文字、版面和樣式，或請 AI 代理修改選取的投影片。你可以在第一版之後持續調整這份簡報。",
        question3: "我可以根據現有的簡報或文件建立新簡報嗎？",
        answer3:
          "可以。把一份簡報或文件當作參考素材，附加到新的簡報中。若要直接在現有簡報上操作，需要明確匯入它。請檢查匯入後的投影片是否有版面變化或圖片遺失。",
        question4: "我可以使用自己的品牌顏色、字型和標誌嗎？",
        answer4:
          "可以。套用一個包含你品牌顏色、字體和標誌的設計系統，並在多份簡報中重複使用。你也可以提供一份參考簡報，引導 AI 代理的設計選擇。",
        question5: "我可以在 PowerPoint 或 Google 簡報中使用我的簡報嗎？",
        answer5:
          "匯出一個 PPTX 檔案，即可在 PowerPoint 中開啟。若要在 Google 簡報中使用，請在那裡匯入這個檔案。匯出後請檢查字型和版面，因為不同編輯器之間的呈現效果可能不同。",
      },
      howItWorksDescribe:
        "描述你的主題、受眾和語氣。附上參考簡報。從 UI 或你自己的 AI 工作流程開始。",
      signInIntegration:
        "登入後，即可透過 webhook、MCP 或 A2A 整合存取 Slides。",
      signIn: "登入",
      tryNow: {
        step: "第 {{current}} 步，共 {{total}} 步",
        q1: "你需要什麼類型的簡報？",
        q1Pitch: "投資人募資簡報",
        q1Sales: "面向客戶的銷售簡報",
        q1Talk: "現場演講或課程搭配材料",
        q1Other: "其他",
        q1OtherPlaceholder: "描述你需要的簡報類型",
        q2Pitch: "公司是什麼，本輪募資情況如何？",
        q2Sales: "你在賣什麼，賣給誰？",
        q2Talk: "演講主題是什麼，聽眾是誰？",
        q2Other: "這份簡報要涵蓋哪些內容？",
        q2Detail: "輸入要點，或者直接給我一個網站連結",
        q2Placeholder: "要點，或 https://example.com",
        q3: "給我一個可參照的風格",
        q3Detail: "貼上一個想要匹配的網站，或者直接選一種調性",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "沒有網站？選一種調性",
        q3VibeMinimal: "極簡、編輯風",
        q3VibeBold: "大膽、高對比",
        q3VibeWarm: "溫暖、有人情味",
        q3VibeTechnical: "技術性強、資料密集",
        answerAction: "加入提示詞",
        composerLabel: "你的提示詞",
        composerPlaceholder: "描述你想要的簡報，或者回答上面的問題。",
        promptTip: "提示詞小提示",
        promptPlaceholder:
          "要具體。說明這是給誰的，貼上你的筆記，或參考一個你想要的網站設計……",
        submit: "產生我的簡報",
        readyHint: "提示詞已就緒 —— 發送給代理吧。",
        promptDeck: "建立{{deck}}。",
        promptSubject: "以下是它應該涵蓋的內容：{{subject}}",
        promptStyleSite: "匹配 {{style}} 的外觀和風格。",
        promptStyleVibe: "風格：{{style}}。",
        promptClose: "起草完整的簡報並附上演講者備註，然後帶我過一遍大綱。",
        deckPitch: "一份投資人募資簡報",
        deckSales: "一份面向客戶的銷售簡報",
        deckTalk: "一份現場演講的搭配簡報",
        designReference: "設計參考",
        websiteUrl: "網站 URL",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "檢視網站",
        crawlError:
          "我們無法檢視此網站。它可能封鎖了自動存取。請嘗試其他網址，或上傳設計參考。",
        or: "或",
        uploadDesignReference: "上傳設計參考",
        importDesignSystem: "匯入設計系統",
        loginDesignSystems: "登入以管理設計系統。",
        promptCreatePrefix: "建立一份",
        deckTypeLabel: "簡報類型",
        deckCapitalRaise: "募資",
        deckOfferingMemorandum: "發行備忘錄",
        deckB2bSales: "B2B 銷售提案",
        deckTeamMeeting: "團隊會議議程",
        deckLiveTalk: "現場演講搭配",
        promptDeckFor: "簡報，主題為",
        promptTextShouldBe: "文字應",
        textAmountLabel: "文字量",
        textMinimal: "極少",
        textBrief: "簡潔",
        textThorough: "詳盡",
        findingTitle: "標題",
        findingDescription: "說明",
        findingColors: "顏色",
        findingFonts: "字型",
        findingPrimaryColor: "主色",
        findingAccentColor: "強調色",
        findingHeadingFont: "標題字型",
        findingBodyFont: "內文字型",
        styleGuidePrefix: "適用於以下網站的風格指南：",
      },
    },
    chat: {
      faq: {
        question1: "Agent-Native Chat 是什麼？",
        answer1:
          "Agent-Native Chat 是一款面向開發者的免費開源 AI 聊天應用鷹架，提供已儲存的對話串、agent 聊天介面、驗證、共用 actions 和即時同步。你可以為自己的應用新增特定領域的資料和行為。",
        question2: "Chat 是一個成品 AI 助理嗎？",
        answer2:
          "Chat 提供一個可運作的對話介面以及背後的框架。它包含一個範例 action，但業務工作流程和第三方服務整合需要你自行實作與設定。",
        question3: "我可以在聊天介面之外新增畫面嗎？",
        answer3:
          "可以。為你工作流程所需的清單、佇列、編輯器或其他檢視新增路由和元件，並將它們連接到 agent 使用的同一組 actions 和應用資料上。",
        question4: "Chat 是否包含與我業務工具的連線？",
        answer4:
          "這個極簡範本不包含特定領域的服務整合。請為你的應用新增所需的連線和存取規則。如果已有某個 Agent-Native 應用正好符合你的工作流程，它的範本可能是更合適的起點。",
        question5: "我可以自訂並部署自己的版本嗎？",
        answer5:
          "可以。用 CLI 建立一份副本，新增你的 actions、資料和介面，然後部署你的應用。為你的環境設定驗證和服務存取權限，並在與使用者分享之前測試你新增的工作流程。",
      },
      s001: "Chat 應用截圖",
      heroEyebrow: "Chat",
      heroTitle: "打造屬於你自己的 AI 聊天應用",
      heroDescription:
        "一個免費的開源聊天啟動器，具有持久的線程、身份驗證、共享操作以及可以使用自己的工具和螢幕擴展的代理。",
      heroCta: "打造你的聊天應用",
      heroSecondaryCta: "開啟 Chat",
      useCasesHeading: "將對話變成工作助手",
      useCasesBody: "新增操作、數據和螢幕，讓您的代理商回答問題並推進工作。",
      useCase1Title: "根據您團隊的背景回答問題",
      useCase1Body:
        "透過操作連接您的應用程式所需的來源，然後讓代理商將註釋、文件和項目詳細資訊放入一份回覆中。",
      useCase2Title: "為您的代理人提供行動工具",
      useCase2Body:
        "在聊天中建立工作流程原型，呼叫您定義的操作，並優化代理處理每個步驟的方式。",
      useCase3Title: "使結果可用",
      useCase3Body:
        "在佇列、表格或編輯器中開放代理程式工作，以便人們可以檢查並繼續使用相同的共享資料。",
      keyFeaturesEyebrow: "核心功能",
      keyFeaturesHeading: "為你的 agent 及其介面提供的起點",
      feature1Title: "持久的對話",
      feature1Body:
        "從包含的歷史記錄側邊欄建立、重新開啟、重新命名、固定和存檔執行緒。",
      feature2Title: "全頁代理聊天",
      feature2Body:
        "從聊天介面和運行時開始，為您自己的指令、工具和工作流程做好準備。",
      feature3Title: "連結您自己的服務",
      feature3Body:
        "為 Granola、Linear、Drive 或 Notion 等工具添加提供程式操作和連接流程；初學者將這些整合留給您的應用程式。",
      feature4Title: "共同行動",
      feature4Body: "將代理工具和介面操作保持在同一操作介面上。",
      feature5Title: "即時工作區狀態",
      feature5Body: "使用戶和客服人員的當前導航和所選工作保持同步。",
      feature6Title: "客製化螢幕",
      feature6Body: "當對話需要佇列、編輯器或其他網域介面時新增焦點視圖。",
      finalCtaHeading: "建構你的第一個 agent 工作流程",
      finalCtaBody: "建立你的副本，並新增使用者需要的第一個 action。",
      finalCtaButton: "打造你的聊天應用",
    },
  },
  skillsPage: {
    metaTitle:
      "代理技能 - 面向編碼代理的 Visual Plan、Visual Recap 和 Visual Edit",
    metaDescription:
      "安裝由 Agent-Native 應用支援的技能，讓你的編碼代理能進行視覺化規劃、PR 回顧和本機視覺化編輯。",
    metaOgDescription:
      "為你的編碼代理新增由 Agent-Native 應用驅動的斜杠指令，可託管、檢查並自訂。",
    metaKeywords:
      "代理技能, visual plan, visual recap, visual edit, 編碼代理, Claude Code, Codex, PR 審查, 規劃, agent-native",
    heroTitle: "給你的編碼代理新的超能力",
    heroBody:
      "安裝由 Agent-Native 應用支援、可完全自訂的應用技能：實現前做視覺化規劃，變更落地後做視覺化 PR 回顧，並視覺化編輯本機 UI 流程。",
    sectionTitle: "面向編碼代理的應用支援技能",
    sectionBody:
      "使用託管的可分享應用連結、本機檔案，或自託管/自訂應用；代理會獲得指令，並在需要時獲得匹配的 MCP 表面。",
    ctaBody:
      "適用於 Claude Code、Codex、Cursor、Pi、OpenCode、GitHub Copilot / VS Code 以及類似編碼代理。",
    readVisualPlansDocs: "閱讀 Visual Plans 檔案",
    browseTemplates: "瀏覽範本",
    visualPlan: {
      name: "視覺化計畫",
      tagline: "寫程式碼前先審閱",
      description:
        "把編碼工作轉成可分享的計畫，包含圖表、檔案說明和可選 UI 草圖。",
      feature1: "在變更落地前看清實現形狀",
      feature2: "評論、修訂、核准或交接",
      videoAriaLabel: "Visual Plan 技能示範影片",
    },
    visualRecap: {
      name: "視覺化回顧",
      tagline: "變更後再審閱",
      description:
        "把 PR 或 git diff 轉成可分享的變更回顧，說明改了什麼以及為什麼。",
      feature1: "總結 schema、API 和檔案變更",
      feature2: "可選取發布一條固定的 PR 評論",
      videoAriaLabel: "Visual Recap 技能示範影片",
    },
    visualEdit: {
      name: "視覺化編輯",
      tagline: "編輯本機 UI 流程",
      description:
        "把正在執行的 localhost 應用作為 URL 支援的畫面開到 Design 中，用於視覺化審閱和編輯。",
      feature1: "從有序 URL 佈局多畫面流程",
      feature2: "檢查、複製並調整即時路由狀態",
      videoAriaLabel: "Visual Edit 技能示範影片",
    },
  },
  downloadPage: {
    metaTitle: "下載 Agent-Native 桌面版",
    metaDescription:
      "安裝開放原始碼應用程式，使用模組自訂功能與外觀。查看 Mac、Windows 和 Linux 桌面版的發布情況。",
    getApp: "取得 {{app}}",
    alreadyInstalled: "已安裝 Agent-Native？",
    makeMod: "製作自己的模組",
    pickModApp: "開啟「模組」，為 {{app}} 選擇「製作模組」。",
    pickMod: "開啟「模組」，點選「製作模組」，再選擇支援的應用程式。",
    describeMod: "向代理程式描述想做的變更，試用後再決定是否保留。",
    openMods: "開啟模組",
    setupApp: "打造專屬的 {{app}}",
    setupIntro: "新增功能，讓 {{app}} 更符合你的工作習慣。",
    getVia: "透過 Agent-Native 取得",
    standard: "偏好標準版嗎？",
    downloadFrom: "從 {{host}} 下載",
    openListing: "開啟 {{app}} 的頁面",
    backHere: "然後回到這裡。",
    chooseInstaller: "選擇安裝程式",
    openInstaller: "安裝 Agent-Native",
    continueApp: "繼續使用 {{app}}",
    returnHere: "在 {{app}} 頁面選擇「取得」即可安裝。",
    openApp: "在 Agent-Native 中開啟 {{app}}",
    otherDownloads: "其他下載選項",
    chooseMac:
      "在 Mac 上打開「蘋果」選單，選擇「關於這台 Mac」即可查看晶片型號。",
    downloading: "正在下載 Agent-Native",
    mobileTitle: "在電腦上繼續",
    shareDesktop: "分享下載連結",
    emailTitle: "取得 Agent-Native 桌面版",
    emailHint: "輸入電子郵件地址，即可收到電腦版下載連結。",
    emailSend: "以電子郵件接收連結",
    emailSent: "請到收件匣查看下載連結。",
    emailError: "無法傳送連結。請稍後再試。",
    emailBusy: "傳送中…",
    emailLimit: "要求過於頻繁。請稍後再試。",
    emailAddress: "電子郵件地址",
    afterInstall: "安裝後",
    findApp: "在「應用程式與模組」中尋找 {{app}}",
    notAvailable: "無法使用",
    cached: "正在顯示已儲存的版本 {{version}}。",
    getNotified: "接收通知",
    title: "下載 Agent-Native",
    body: "目前支援搭載 Apple 晶片的 Mac。加入下方的 Windows 或 Linux 候補名單，版本推出時我們會以電子郵件通知你。",
    bodyWithIntel:
      "目前支援搭載 Apple 晶片或 Intel 晶片的 Mac。加入下方的 Windows 或 Linux 候補名單，版本推出時我們會以電子郵件通知你。",
    bodyWithLinux:
      "目前支援 {{mac}} 和 Linux。加入下方的 Windows 候補名單，版本推出時我們會以電子郵件通知你。",
    bodyAvailable: "適用於 {{platforms}}。",
    windowsEdgeWarning:
      "如果 Edge 提示此檔案不常下載，請在「下載」中以滑鼠右鍵按一下該檔案，選擇「保留」，再開啟「刪除」旁的選單，選擇「仍要保留」。",
    installWindows: "開啟下載的 .exe 檔案，依照安裝程式的指示操作。",
    installLinux: "使用 chmod +x 讓下載的 .AppImage 檔案可執行，然後執行它。",
    joined: "已加入候補名單。版本推出時我們會以電子郵件通知你。",
    openDesktop: "開啟 Agent-Native",
    downloadInstaller: "下載安裝程式",
    downloadStarted: "已開始下載",
    installMac:
      "打開下載的 .dmg 檔案，將 Agent-Native 拖到「應用程式」檔案夾，再從該處開啟。",
    downloadAgain: "沒有成功？再試一次下載",
    loadError: "無法載入最新桌面安裝程式。",
    mountError:
      "桌面下載頁無法找到其在此工作區中的路徑。請聯絡工作區管理員檢查應用程式掛載設定。",
    checkingRelease: "正在檢查最新桌面版...",
    retry: "重試",
    unavailable: "此平台沒有可用的安裝程式",
    allPlatforms: "所有平台",
    stable: "穩定版",
    nightly: "Nightly",
    runFromSource: "自行建置",
    runFromSourceBody:
      "透過命令列建立一個 Agent-Native 應用程式，並在 macOS、Windows 或 Linux 上本機執行。",
    comingSoon: "即將推出",
    platforms: {
      mac: {
        primary: "下載 Apple Silicon 版本",
        primaryIntel: "下載 Intel 版本",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "下載 Windows (x64) 版本",
        primaryArm64: "下載 Windows (arm64) 版本",
      },
      linux: {
        primary: "下載 Linux (x64) 版本",
        primaryArm64: "下載 Linux (arm64) 版本",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "品牌資源",
    title: "Agent-Native 標誌",
    body: "下載適用於文章、簡報和社群專案的官方標誌與圖形。SVG 檔案在任何尺寸下都能保持清晰，並支援透明背景。",
    horizontal: {
      title: "橫式標誌",
      body: "建議用於文章標題、網站、簡報及其他橫向版面。",
    },
    symbol: {
      title: "圖形標記",
      body: "獨立圖形適用於頭像、應用程式圖示和緊湊版面。",
    },
    lightBackground: "用於淺色背景",
    darkBackground: "用於深色背景",
    downloadSvg: "下載 SVG",
    usage: {
      title: "品牌使用規範",
      clear: {
        title: "保持清晰",
        body: "保留標誌的原始比例，並在周圍留出足夠空間。",
      },
      contrast: {
        title: "確保對比度",
        body: "淺色背景使用深色版本，深色背景使用淺色版本。",
      },
      original: {
        title: "使用原始素材",
        body: "請勿改色、裁切、旋轉、拉伸或重新排列標誌和圖形。",
      },
    },
  },
  legal: {
    lastUpdated: "上次更新：{{date}}",
    resources: {
      eyebrow: "法律資源",
      title: "Agent-Native 法律資源",
      intro: "適用於 Agent-Native 代管應用程式與服務的獨立法律政策。",
      agentNative: {
        title: "Agent-Native 政策",
        body: "這些頁面將通用政策框架調整為適用於 Agent-Native 開放原始碼專案和託管範例的版本。",
        terms: "Agent-Native 服務條款",
        privacy: "Agent-Native 隱私權政策",
      },
      builder: {
        title: "代管服務的其他政策",
        body: "這些本地副本涵蓋可接受使用、AI 功能、平台規則、暫停與下架、著作權及執法請求。英文版本具有控制效力。",
      },
      links: {
        terms: "SaaS 服務協議",
        privacy: "隱私權政策",
        acceptableUse: "可接受使用政策",
        aiTerms: "AI 條款",
        platformRules: "平台規則",
        takedown: "暫停、下架和資料處理政策",
        lawEnforcement: "執法機關請求政策",
      },
      notIncluded: {
        title: "不包含商業條款",
        body: "Agent-Native 沒有付費方案或企業合約。不包含企業 SLA、支援條款、DPA、安全附錄、專業服務條款及費用等商業資料。",
      },
    },
    privacy: {
      eyebrow: "隱私政策",
      title: "Agent-Native 託管應用程式",
      intro:
        "本政策解釋了 Builder.io 在執行 Agent-Native 託管應用程式、託管範本、示範和官方瀏覽器擴充功能時如何收集、使用、共用和保留資料。",
      scopeCards: {
        hosted: {
          title: "託管應用程式",
          body: "當 Builder.io 為您運營 Agent-Native 服務或託管範本時涵蓋。",
        },
        openSource: {
          title: "開放原始碼",
          body: "不包括您對 MIT 授權的來源程式碼本身的使用。",
        },
        selfHosted: {
          title: "自託管",
          body: "不包括由其他人操作的分叉、自訂或部署。",
        },
      },
      sections: {
        scope: "適用範圍",
        information: "我們收集的資訊",
        cookies: "Cookie 和分析",
        clipsExtension: "Agent-Native Clips Chrome 擴充功能",
        use: "我們如何使用資訊",
        sharing: "共用和第三方",
        chromeLimitedUse: "Chrome Web Store 限制使用",
        retention: "保留和刪除",
        security: "安全性",
        changes: "變更及聯絡方式",
      },
      paragraphs: {
        scope1:
          "Agent-Native 是開放原始碼的，來源程式碼可在 MIT 授權證下獲得。本政策僅適用於 Builder.io 為 Agent-Native 使用者運營的託管應用程式和服務。它不適用於其他人對程式碼的使用，包括分叉、自訂範本、私人部署或自託管版本。如果您操作自己的部署，則您應對自己的資料實踐和隱私政策負責。",
        scope2Prefix: "本政策旨在補充 Builder.io 更廣泛的政策",
        scope2Suffix: "對於 Agent-Native 託管應用程式行為。",
        cookies:
          "Agent-Native 文件網站和託管應用程式可能會使用必要的 Cookie 來進行驗證與安全防護、儲存語言或主題等偏好設定，以及執行已設定的分析技術。如果部署已進行設定，文件網站可能會載入 Google Analytics 或 Google Tag Manager；託管服務也可能使用第一方分析來衡量可靠性和功能使用情況。我們不會將託管應用程式內容用於第三方廣告。您可以在瀏覽器設定中管理 Cookie，但停用必要 Cookie 可能會導致無法登入或使用其他功能。",
        clips1:
          "Agent-Native Clips Chrome extension 可幫助您開始基於瀏覽器的錄製，並在啟用後將瀏覽器診斷附加到剪輯。它可能會收集所選的捕獲來源、您選取包含的攝影機和麥克風媒體、活動分頁標題和 URL，以及將擴充功能連線到託管 Clips 所需的驗證狀態。",
        clips2:
          "開發者記錄是可選的。啟用後，擴充功能可能會在紀錄處於活動狀態時從所選分頁收集經過編輯的主控台訊息、JavaScript 異常和 fetch/XHR 中繼資料，例如方法、URL、狀態、計時和失敗詳細資訊。該擴充功能並非旨在收集請求內文、回應內文、cookie 或授權標頭。",
        clipsAnchor:
          "對於 Chrome Web Store 披露，請使用此部分作為擴充功能隱私政策錨點：",
        sharing1:
          "我們不會出售 Agent-Native 託管應用程式資料或將其用於第三方廣告。當您使用的功能需要這些服務時，我們會與幫助運營託管服務的服務提供者共用資料，例如雲端基礎設施、儲存、驗證、電子郵件、可觀察性、AI 和轉錄提供者。",
        sharing2:
          "當您連線整合時，託管應用程式可能會根據您的設定和提供者自己的條款向該提供者傳送資料或從該提供者接收資料。為了安全、防止濫用、遵守法律或保護使用者和服務，我們也可能會在需要時披露資訊。",
        chromeLimitedUse:
          "對於 Agent-Native Clips Chrome extension，我們對從 Chrome extension APIs 收到的資訊的使用遵守 Chrome Web Store 使用者資料政策，包括限制使用要求。擴充功能收集的瀏覽器活動用於提供面向使用者的紀錄和診斷工作流程，而不是用於廣告、轉售、信譽或不相關的分析。",
        retention1:
          "我們會根據需要保留託管應用程式資料，以提供服務、維護工作區歷史紀錄、遵守義務、解決爭議或提高可靠性和安全性。使用者可以透過相關的應用程式控制項（如果可用）刪除剪輯、檔案、資源和其他託管應用程式內容。",
        retention2:
          "刪除的內容可能會在備份、記錄或審核紀錄中保留一段有限的時間，然後根據操作保留計畫將其刪除。",
        security:
          "我們使用合理的管理、技術和組織保障措施來保護託管應用程式資料，包括存取控制、傳輸加密、監控和操作安全實踐。沒有任何線上服務可以保證完美的安全性，因此使用者應避免在錄音或提示中包含秘密或敏感資訊，除非他們打算與託管應用程式共用該資訊。",
        changes1:
          "隨著 Agent-Native 託管應用程式的變化，我們可能會更新此政策。頁面頂部的更新日期顯示該政策上次修訂的時間。",
        changes2Prefix:
          "對於隱私請求或疑問，請透過以下列出的支援和隱私管道聯絡 Builder.io",
      },
      dataCategories: {
        account: {
          title: "帳戶和工作區資訊",
          body: "用於登入並使託管工作區分開的姓名、電子郵件地址、組織成員身分、驗證識別碼和應用程式設定。",
        },
        hostedContent: {
          title: "託管應用程式內容",
          body: "Content 您在託管 Agent-Native 範本中建立或上傳，例如錄音、逐字稿、檔案、評論、工作、提示、代理回應、檔案和設定。",
        },
        integrations: {
          title: "連線的整合資料",
          body: "來自您選取連線的服務的資料，例如行事曆、Slack、電子郵件、儲存或開發人員工具，僅限於託管應用程式中顯示的範圍和工作流程。",
        },
        usage: {
          title: "用途和技術資料",
          body: "用於操作、保護和改進託管服務的設備、瀏覽器、IP 地址、診斷記錄、頁面和功能使用情況、錯誤和安全事件。",
        },
      },
      uses: {
        provide:
          "提供、同步和操作託管的 Agent-Native 應用程式及其代理工作流程。",
        transform:
          "當您要求託管應用程式執行此操作時，可以紀錄、轉錄、總結、搜尋、共用或轉換內容。",
        auth: "驗證使用者身分、管理組織、實施存取控制並防止濫用。",
        support: "偵錯事件、提供支援、衡量可靠性並改善託管產品體驗。",
        comply: "遵守法律、安全和平台義務。",
      },
      links: {
        builderPrivacy: "隱私政策",
        builderPrivacyFull: "Builder.io 隱私政策",
      },
    },
    about: {
      eyebrow: "關於 Agent-Native",
      title: "為 agents 與人打造的開放原始碼應用程式",
      intro:
        "Agent-Native 是開放原始碼框架，用來建立讓 AI agents 與使用者介面共用相同 actions、資料和應用程式狀態的應用程式。",
      sections: {
        project: {
          title: "共用的執行模型",
          body: "Agent-Native 將 agent 與介面視為平等夥伴。同一個 action 可以提供 UI 控制項、agent 工具、HTTP 端點、MCP 或 A2A 能力、CLI 指令和可稽核流程。共用的 SQL 狀態讓人的視圖和 agent 的視圖保持一致，而不是另外建立隱藏系統。",
        },
        openSource: {
          title: "預設開放原始碼",
          body: "原始碼以 MIT 授權發布於 BuilderIO/agent-native 儲存庫。開發者可以檢查實作、在本機執行、選擇資料庫和模型供應商，並依產品需要調整。託管服務與 fork 及自託管部署分開營運。",
        },
        hosted: {
          title: "託管與自託管",
          body: "Builder.io 在 agent-native.com 營運 Agent-Native 託管應用程式和文件。框架也為想要部署及維護自己應用程式的團隊而設計。相同的 action 合約、存取邊界、agent 指示和公開協定都能在原始碼和文件中檢查。",
        },
        community: {
          title: "公開建置",
          body: "專案透過 GitHub issue、pull request、文件和 Agent-Native 社群公開開發。閱讀文件了解架構，檢查原始碼驗證實作，或加入社群討論使用情境並貢獻改動。",
        },
      },
    },
    contact: {
      eyebrow: "聯絡",
      title: "聯絡 Builder.io 了解 Agent-Native",
      intro:
        "使用以下支援、原始碼和社群管道提問、回報問題、建議改善，或提出 Agent-Native 的安全疑慮。",
      emailLabel: "寄信至 support@builder.io",
      sections: {
        support: {
          title: "產品與託管服務支援",
          body: "如果你對託管應用程式、帳戶存取、文件問題或無法解決的行為有疑問，請寄信至 support@builder.io。請提供公開 URL、最小可重現描述和相關請求或執行識別碼。請勿在支援訊息中傳送密碼、API 金鑰、Bearer token 或私人客戶資料。",
        },
        source: {
          title: "開放原始碼專案與社群",
          body: "使用 GitHub 儲存庫回報原始碼錯誤、提出功能建議、提交 pull request 或討論實作。Discord 適合需要和其他開發者交流的問題。請先搜尋既有 issue 和文件，讓維護者取得必要背景。",
        },
        security: {
          title: "安全性回報",
          body: "不要在公開 issue 或聊天中揭露尚未修補的漏洞。請透過可用的安全管道聯絡 Builder.io，只提供重現和評估所需的資訊。請勿在一般支援請求中提供憑證、私人資料或漏洞利用材料。",
        },
        legal: {
          title: "法律與隱私",
          body: "隱私問題請先閱讀 Agent-Native 隱私政策和 Builder.io 法律資源，再聯絡支援團隊。Builder.io, Inc. 地址為 95 3rd Street, 2nd Floor, San Francisco, CA 94103, United States。託管服務條款和自託管責任載於服務條款。",
        },
      },
    },
    terms: {
      eyebrow: "服務條款",
      title: "Agent-Native 託管應用程式",
      intro:
        "當 Builder.io 為您運營 Agent-Native 託管應用程式、託管範本、示範和官方託管服務時，這些條款適用。",
      scopeCards: {
        hosted: {
          title: "託管應用程式",
          body: "當您使用由 Builder.io 操作的 Agent-Native 應用程式或範本時，將受到保護。",
        },
        openSource: {
          title: "開放原始碼",
          body: "MIT 授權的來源程式碼在其開放原始碼授權證下仍然可用。",
        },
        selfHosted: {
          title: "自託管",
          body: "由您或其他人操作的單獨部署不是 Builder.io 託管服務。",
        },
      },
      sections: {
        scope: "範圍和相關術語",
        hostedService: "託管服務",
        accounts: "帳戶和工作區",
        content: "您的內容和權限",
        agents: "代理、AI 輸出和整合",
        acceptableUse: "可接受的使用",
        openSource: "開放原始碼和自託管",
        suspension: "暫停和終止",
        disclaimers: "免責聲明和責任",
        changes: "變更及聯絡方式",
      },
      paragraphs: {
        scope1:
          "Agent-Native 是開放原始碼的，其來源程式碼可在 MIT 授權證下獲得。這些條款僅適用於 Builder.io 為 Agent-Native 使用者運營的託管應用程式和服務。它們不管理在 Builder.io 之外執行的分叉、自訂範本、私人部署或自託管版本。",
        scope2Prefix: "這些術語補充了 Builder.io 的更廣泛範圍",
        scope2Middle: "和 Agent-Native",
        scope2Suffix:
          "如果您代表公司或組織使用託管 Agent-Native 應用程式，則表示您有權接受該組織的這些條款。",
        scope3:
          "Agent-Native 沒有付費方案或付費託管訂閱。除非另行簽署書面協議，Builder.io 的商業條款（例如訂單表、費用、企業支援、服務級別和資料處理附錄）不屬於本服務的一部分。",
        hostedService:
          "Builder.io 可以提供託管的 Agent-Native 應用程式、範本、示範、共用工作區、瀏覽器擴充功能和相關代理工作流程。隨著產品的發展，託管服務可能會更新、限制、暫停或終止。",
        accounts1:
          "您對帳戶資訊的準確性、帳戶下的活動以及保證憑證的安全負責。託管 Agent-Native 應用程式可能包括組織功能、邀請、共用資源、連線整合和特定於應用程式的存取控制。僅邀請使用者並連線您有權使用的服務。",
        accounts2:
          "如果您認為帳戶、工作區、整合或共用資源已被外洩或濫用，請立即聯絡 Builder.io 支援人員。",
        content1:
          "您保留對您建立、上傳、紀錄、匯入或連線到託管 Agent-Native 應用程式的內容的所有權。您授予 Builder.io 託管、處理、傳輸、顯示、轉換、分析和儲存該內容所需的有限權限，以便託管應用程式及其代理工作流程可以執行。",
        content2:
          "您有責任擁有您向服務提供的內容、錄音、提示、檔案、憑證和連線的整合資料所需的權利和權限。",
        agents1:
          "託管 Agent-Native 應用程式可以根據您的要求執行 AI 代理、工具、自動化和提供者整合。 AI 產生的輸出可能不完整、不準確或不適合特定用途。在依賴重要的輸出、操作、匯出和訊息之前先對其進行審查。",
        agents2:
          "當您連線第三方服務時，您對這些服務的使用仍受其自身的條款、限制、權限和隱私慣例的約束。",
        openSource:
          "這些條款不會更改 Agent-Native 程式碼的開放原始碼授權。如果您下載、分叉、修改或自託管 Agent-Native，則 MIT 授權證和您為自己的部署設定的條款將管轄該使用。您負責您所操作的部署的安全性、隱私性、合規性、操作和使用者支援。",
        suspensionPrefix:
          "當需要保護使用者、遵守法律、防止濫用、解決安全風險或運營服務時，Builder.io 可以暫停或限制對託管 Agent-Native 服務的存取。您可以隨時停止使用託管服務。某些資料可能會在備份、記錄或審核紀錄中保留一段有限的時間，如",
        disclaimers1:
          "託管 Agent-Native 服務按原樣和可用狀態提供，並遵守適用法律以及您與 Builder.io 簽訂的任何單獨書面協議。 Builder.io 不保證託管應用程式、整合、自動化或 AI 輸出不會中斷、無錯誤或滿足所有要求。",
        disclaimers2Prefix:
          "在法律允許的最大範圍內，Builder.io 對託管 Agent-Native 服務的責任受到 Builder.io 更廣泛的條款中所述的限制。",
        disclaimers2Suffix: "或適用於您的使用的其他書面協議。",
        changes1:
          "隨著 Agent-Native 託管應用程式的變化，我們可能會更新這些條款。頁面頂部的更新日期顯示了條款的最新修訂時間。",
        changes2Prefix:
          "如果對這些條款有疑問，請透過 Builder.io 中列出的支援管道聯絡 Builder.io",
      },
      hostedServicePoints: {
        create: "建立和操作託管 Agent-Native 工作區和範本應用程式。",
        workflows: "執行您選取使用的代理工作流程、操作、自動化和整合。",
        store:
          "儲存提供服務所需的託管應用程式內容、設定、組織資料和連線帳戶狀態。",
        improve: "測量、保護、偵錯和改進託管 Agent-Native 服務。",
      },
      acceptableUse: {
        laws: "請勿使用託管 Agent-Native 應用程式來違反法律、侵犯權利或傷害人員或系統。",
        bypass: "不要嘗試繞過存取控制、速率限制、安全邊界或租戶隔離。",
        malware: "請勿上傳惡意軟體、憑證盜竊材料或旨在破壞服務的內容。",
        spam: "請勿使用該服務傳送垃圾郵件、未經授權進行抓取或濫用連線的提供者。",
        sensitive:
          "除非您獲得授權並且該應用程式適合該用途，否則請勿將機密或敏感的受監管資料放入託管應用程式中。",
      },
      links: {
        builderTerms: "服務條款",
        privacyPolicy: "隱私政策",
      },
    },
  },
  nav: {
    mods: "模組",
    cli: "CLI",
    legacyApps: "舊版應用程式",
    headlessApps: "無介面應用程式",
    modStart: "快速入門",
    modManage: "管理應用程式和 Mod",
    modPublish: "建立並發布模組",
    modReference: "CLI 參考",
    overview: "概覽",
    coreArchitecture: "核心架構",
    dataAuthGovernance: "資料、認證與治理",
    usingYourAgent: "使用你的 Agent",
    agentResources: "代理資源",
    integrations: "整合",
    advancedRuntime: "進階：擴充功能執行時",
    templatesSection: "應用程式",
    gettingStarted: "入門",
    createWithAgent: "使用智慧代理建立",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "什麼是 Agent-Native？",
    agentSurfaces: "Agent 介面",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "核心概念",
    agentNativeToolkit: "工具包",
    toolkitOverview: "總覽",
    toolkitFoundations: "基礎",
    toolkitUiPrimitives: "UI 原語",
    customDesignSystem: "自訂設計系統",
    toolkitEditorsCanvases: "編輯器與畫布",
    toolkitContextKnowledge: "脈絡與知識",
    toolkitSharing: "分享",
    toolkitCollaboration: "協作",
    toolkitSettings: "設定",
    toolkitOrgTeam: "組織與團隊",
    toolkitSetupConnections: "設定與連線",
    toolkitCommandNavigation: "命令與導覽",
    toolkitResources: "資源",
    toolkitAgentUx: "智慧代理體驗",
    toolkitDashboard: "儀表板",
    toolkitChatHistory: "聊天記錄",
    toolkitAgentPage: "代理頁面",
    toolkitNotifications: "通知",
    toolkitHistory: "歷史",
    toolkitCommentsReview: "評論與審核",
    toolkitObservability: "可觀測性",
    featureKits: "功能套件",
    appChrome: "應用程式外殼",
    capabilityPackages: "能力套件",
    capabilityPackagesOverview: "總覽",
    packageLifecycle: "套件生命週期",
    versioningAndStability: "版本與穩定性",
    templatesOverview: "範本",
    pureAgentApps: "自動化優先應用程式",
    faq: "常見問題",
    server: "伺服器",
    serverOverview: "總覽",
    serverMiddleware: "中間件",
    serverPlugins: "外掛",
    serverRoutes: "路由",
    client: "用戶端",
    clientOverview: "總覽",
    clientDataSync: "資料與同步",
    clientAgentChat: "Agent 聊天",
    clientAdvanced: "進階",
    clientSyncInternals: "同步內部機制",
    clientEntryPoints: "入口點",
    routing: "路由",
    actions: "行動",
    actionsPackageSection: "Actions 套件",
    actionsPackageOverview: "總覽",
    actionsPackageQuickstart: "快速開始",
    actionsPackageWhy: "為什麼選擇 Actions？",
    actionsPackageIntegrations: "框架整合",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue 與 Nuxt",
    actionsPackageSvelte: "Svelte 與 SvelteKit",
    actionsPackageServers: "其他框架與伺服器",
    actionsPackageSurfaces: "CLI、MCP 與 AI SDK",
    actionsPackageAuthMigration: "驗證與遷移",
    actionsPackageBeyond: "超越 Actions",
    actionsOverview: "總覽",
    actionsDefining: "定義 Actions",
    actionsAccessControl: "存取與授權",
    actionsRunContext: "執行情境",
    actionsOtherSurfaces: "其他介面",
    actionsAdvanced: "進階與舊版",
    actionsAgentTools: "正式環境 Agent 存取權限",
    publicAgentWeb: "公開 Agent Web",
    database: "資料庫",
    databaseProviders: "資料庫提供者",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "國際化",
    localFileMode: "本機檔案模式",
    fileUploads: "檔案上傳",
    stagedUploads: "分階段上傳",
    deployment: "部署",
    deploymentOverview: "總覽",
    deploymentProviders: "託管服務提供者",
    deploymentProduction: "正式環境與進階",
    deployAnApp: "部署應用程式",
    workspaceDeployment: "工作區部署",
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
    deploymentOtherPlatforms: "其他平台",
    ssrCaching: "SSR 快取",
    deploymentEnvironmentVariables: "部署：環境變數",
    updatingUiInProduction: "在正式環境中更新 UI",
    environmentVariables: "環境變數",
    telemetry: "遙測",
    progress: "進度",
    authentication: "認證",
    multiTenancy: "多租戶",
    organizationsTeamsPermissions: "組織、團隊與權限",
    administeredDeployments: "管理式部署",
    securityDataScoping: "安全與資料作用域",
    sharingPrivacy: "共用與隱私",
    trackingAnalytics: "跟蹤與分析",
    auditLog: "審計記錄",
    doctorCodeChecks: "Doctor（程式碼檢查）",
    observability: "可觀測性",
    recorder: "記錄器",
    observationalMemory: "觀測記憶",
    ciEvalGate: "CI 評測門禁",
    usingYourAgentOverview: "概覽",
    contextAwareness: "脈絡感知",
    agentMentions: "Agent 提及",
    voiceInput: "語音輸入",
    dropInAgent: "嵌入式 Agent",
    componentApi: "元件 API",
    nativeChatUi: "原生聊天 UI",
    agentkit: "AgentKit",
    generativeUi: "生成式 UI",
    realTimeCollaboration: "即時協作",
    agentResourcesOverview: "代理資源概覽",
    skills: "技能",
    customAgentsTeams: "自訂 Agents 與團隊",
    workspaceGovernance: "工作區治理",
    recurringJobs: "定期工作",
    automations: "自動化",
    compareFrameworks: "框架比較",
    dataPrograms: "資料程式",
    multiAppWorkspaces: "多應用工作區",
    onboardingApiKeys: "入門與 API 金鑰",
    messaging: "訊息（Slack、Email...）",
    messagingRecipes: "訊息範例",
    messagingInternals: "訊息內部機制",
    dispatch: "調度",
    portal: "Portal",
    a2aProtocol: "A2A 協議",
    mcpClients: "MCP 用戶端（新增工具）",
    httpApi: "HTTP API（呼叫行動）",
    mcpServer: "MCP 伺服器（暴露你的應用）",
    externalAgents: "外部 Agents（連線主機）",
    externalAgentsCatalog: "外部 Agents 目錄",
    mcpApps: "MCP Apps（行內 UI）",
    webMcp: "WebMCP（瀏覽器工具）",
    crossAppSso: "跨應用 SSO",
    notifications: "通知",
    automationConnectors: "工作流程連接器",
    workspaceConnections: "工作區連線",
    creatingTemplates: "建立範本",
    syncingTemplateChanges: "同步範本變更",
    writingAgentInstructions: "編寫 Agent 指令",
    embeddingSdk: "嵌入 SDK",
    agentNativeCodeUi: "Agent-Native 程式碼 UI",
    harnessAgents: "Harness 代理",
    adapters: "轉接器",
    cliAdapters: "CLI 轉接器",
    processors: "迴圈內處理器",
    durableResume: "持久恢復",
    durableBackgroundRuns: "持久背景執行",
    blueprintInstaller: "Blueprint 安裝器",
    chat: "聊天",
    chatOverview: "總覽",
    chatFeatures: "功能",
    chatAgent: "與 Agent 對話",
    chatIntegrations: "跨應用使用",
    chatDevelopers: "開發者指南",
    calendar: "行事曆",
    calendarOverview: "總覽",
    calendarAgent: "與 Agent 對話",
    calendarFeatures: "功能",
    calendarIntegrations: "跨應用使用",
    calendarDevelopers: "開發者指南",
    content: "內容",
    contentOverview: "總覽",
    contentEditing: "寫作與整理",
    contentDatabases: "集合與表單",
    contentSync: "本機檔案與同步",
    contentDevelopers: "開發者指南",
    plans: "Plans",
    visualPlans: "視覺化計畫",
    planReviewWorkflow: "審核與評論",
    planAutomations: "事件與自動化",
    planLocalAndDesktop: "本機檔案與桌面",
    planDevelopers: "開發者指南",
    appSkills: "應用程式 Skills",
    turnIntoApp: "轉換為應用程式",
    prVisualRecap: "PR 視覺化回顧",
    planPluginMarketplace: "Plan 外掛與市場",
    slides: "幻燈片",
    slidesOverview: "總覽",
    slidesFeatures: "功能",
    slidesAgent: "與 Agent 對話",
    slidesIntegrations: "跨應用使用",
    slidesDevelopers: "開發者指南",
    analytics: "分析",
    analyticsOverview: "總覽",
    analyticsDashboards: "儀表板與分析",
    analyticsConnectors: "連線資料來源",
    analyticsMonitoringAndSessions: "監控與工作階段重播",
    analyticsDevelopers: "開發者指南",
    mail: "郵件",
    mailOverview: "總覽",
    mailAgent: "與 Agent 對話",
    mailInbox: "收件匣與自動化",
    mailDraftsAndQueue: "草稿與排程",
    mailDevelopers: "開發者指南",
    clips: "剪輯",
    clipsOverview: "總覽",
    clipsFeatures: "功能",
    clipsAgent: "與 Agent 對話",
    clipsIntegrations: "跨應用使用",
    clipsDevelopers: "開發者指南",
    clipsEmbed: "嵌入 Clips",
    assets: "資產",
    assetsOverview: "總覽",
    assetsGeneration: "產生與精煉",
    assetsPresets: "預設集",
    assetsIntegrations: "跨應用使用",
    assetsDevelopers: "開發者指南",
    design: "Design",
    designOverview: "總覽",
    designFeatures: "功能",
    designAgent: "與 Agent 對話",
    designIntegrations: "跨應用使用",
    designDevelopers: "開發者指南",
    dispatchOverview: "總覽",
    dispatchFeatures: "功能",
    dispatchAgent: "與 Agent 對話",
    dispatchIntegrations: "跨應用使用",
    dispatchDevelopers: "開發者指南",
    dispatchReference: "操作與資料參考",
    forms: "表單",
    formsOverview: "總覽",
    formsFeatures: "功能",
    formsAgent: "與 Agent 對話",
    formsIntegrations: "跨應用使用",
    docsComponents: "Docs Components",
    formsDevelopers: "開發者指南",
    onThisPage: "本頁面內容",
    apps: "應用程式",
    sections: "章節",
    sourcesAndGrading: "來源與評分方式",
    license: "授權",
    credits: "致謝",
    relatedGuides: "相關指南",
    appReview: "{{app}} 評測",
    relatedLinks: "相關連結",
  },
  desktopHome: {
    title: "{{word}}每個人的應用程式。",
    word: "適應",
    intro: "安裝免費的開源應用程式，再用你自己的 AI 代理或社群模組修改它們。",
    explore: "探索應用程式",
    heroVideo: "Agent-Native Desktop 中，「應用程式與模組」與代理對話並排開啟",
    frictionTitle: "打造專屬應用程式，隨時保持最新。",
    frictionBody: "AI 代理可以改程式碼，但設定、建置和更新仍然要你自己來。",
    onYourOwn: "靠你自己",
    withAgentNative: "使用 Agent-Native",
    routeStart: "開源應用程式",
    routeEnd: "你的自訂應用程式",
    clone: "複製",
    setUp: "設定",
    edit: "編輯",
    build: "建置",
    debug: "除錯",
    rebuild: "重新建置",
    update: "更新",
    pick: "挑選",
    prompt: "提出需求",
    use: "使用",
    appsTitle: "免費應用程式，都能隨心自訂。",
    appsBody: "繪製設計草圖、編輯相片、撰寫程式碼或瀏覽網頁。",
    benchmarksBody:
      "不知道該選哪個？在這裡查看開源應用程式的基準測試並進行比較。",
    benchmarksLink: "查看基準測試",
    subscriptionTitle: "使用你現有的訂閱",
    subscriptionBody:
      "透過 ChatGPT 訂閱使用 Codex，或透過 Claude 訂閱使用 Claude Code。Agent-Native 也支援 Antigravity、Muse Code、Grok Build、OpenCode 等。",
    changeTitle: "請代理幫你修改",
    changeBody: "用自己的話描述需求，代理就會直接在應用程式中完成修改。",
    changeVideo: "代理依照對話請求修改 {{app}}",
    modsTitle: "安裝社群模組",
    modsBody: "模組是別人做好並分享出來的修改。一鍵取得，也可以分享你自己的。",
    browseMods: "瀏覽所有模組",
    modVideo: "在 {{app}} 中安裝社群模組",
    agentTitle: "一個代理，串連你的所有應用程式",
    agentBody:
      "你的代理可以從一個應用程式讀取內容，再到另一個應用程式中操作。不必複製貼上。",
    agentVideo: "一個代理從一個應用程式讀取內容，並在另一個應用程式中操作",
    pauseFilm: "暫停動畫",
    playFilm: "播放動畫",
    endTitle: "讓每個應用程式都屬於你",
    endBody: "因為沒有兩個人使用應用程式的方式完全相同。",
    source: "Agent-Native Desktop {{link}}。",
    sourceLink: "免費且開源",
  },
  speed: {
    linkedTests:
      "{{shared}} 參加了兩項測試，我們藉此把 {{extra}} 換算到與 {{other}} 測試相同的尺度上。這裡假設在那些工作上 {{extra}} 與 {{shared}} 的差距相同。",
    separateTests:
      "{{shared}} 出現在兩項比較中。它的評分來自與 {{other}} 的測試。{{extra}} 的評分來自與 {{shared}} 比較的獨立測試。",
    timedVersion:
      "我們對 {{app}} {{timed}} 進行了測速，尚未對本頁多數檢查所使用的 {{checked}} 版本測速。",
    timedMacDocs:
      "我們在 Mac 上對 {{app}} {{timed}} 進行了測速。本頁其餘檢查大多來自其 {{checked}} 版本文件。",
    lightroomClassicTimed:
      "我們測速的是 Lightroom Classic，也就是同一個 Adobe 方案所包含的桌面應用程式。較新的 Lightroom 應用程式會開啟已登入帳號自己的圖庫，因此沒有測速。Lightroom Classic 的速度評分計入 Lightroom 的總分。",
    lightroomClassicGrade:
      "darktable 的評分是 C，Lightroom Classic、RawTherapee 和 LightCraft 的評分都是 D。調亮照片時 darktable 最快，匯出照片時 Lightroom Classic 最快。顯示新資料夾時 Lightroom Classic 花的時間最長，調亮照片時 RawTherapee 花的時間最長，而匯出照片時 LightCraft 花的時間遠遠最長。",
    designAppsTimed:
      "我們用一份含 9,704 個圖層的設計稿測試了 FigCraft、OpenPencil 和我們開發的 Agent-Native Design。檔案較小時，速度差距可能會縮小。兩款網頁應用程式都在本機執行，計時不含載入應用程式本身的時間。",
    taskAppsTimed:
      "我們在同一台 Mac 上用 Chrome 測試了 Super Productivity 和 Vikunja 處理 3,000 項工作的速度。Todoist 每個專案最多只能有 300 項未完成的工作。",
    whiteboardAppsTimed:
      "我們在自建的本機測試頁面中只測試了 tldraw 和 Excalidraw，每張座位圖有 3,240 個座位。AFFiNE 未納入這次測試。",
    drawioTimed:
      "draw.io 剛好達到 A 級。去掉第一輪後就會降至 B 級。每次去掉一輪，分數介於 89.9 到 93.0 之間。我們用 8 張各有 3,240 個座位的座位圖，將 draw.io 與 Excalidraw 比較，為 draw.io 評分。兩款編輯器都在本機離線執行。Lucidchart 未參與這次測試。Excalidraw 的 A 級評分來自另一次與 tldraw 的比較測試。",
    syncAppsTimed:
      "我們在同一台 Linux 電腦的兩個本機資料夾之間測試了 Syncthing 和 Nextcloud 的同步時間，包含等待應用程式偵測變更的時間。我們沒有測量網路速度，也沒有測試 Dropbox 或 Google Drive。",
    mailAppsTimed:
      "我們對 MailCraft 和 Thunderbird 的速度等級僅比較這兩款應用程式，在 Linux 上進行測試，並使用 100,000 封虛構郵件。我們在 Linux 上計時測量了 MailCraft 的桌面應用程式。Outlook 沒有參與該測試。",
  },
  grades: {
    app: "應用程式",
    tableLabel: "各應用程式的評分",
    about: "關於這些評分",
    notGraded: "未評分",
    howWeGrade: "我們的評分方式",
    price: "價格",
    customization: "自訂",
    levelFullSource: "完整原始碼",
    levelExtensions: "擴充功能",
    levelSettings: "設定",
    noImport: "僅測試開啟 · 未匯入",
    overallBreakdown: "{{app}} 綜合評級的計算方式",
    scoreBreakdown: "{{app}} 目前得分的計算方式",
    gradeWeight: "佔評級的 {{n}}%",
    scoreWeight: "佔得分的 {{n}}%",
    importChecks: "{{total}} 項匯入檢查中有 {{passed}} 項通過",
    amplitudeImport:
      "PostHog 成功匯入全部 10 個事件和 5 位使用者，並通過 248 項屬性檢查，但 10 個事件顯示的都是匯入程式的作業系統版本，而非訪客的版本。",
    openingCount: "{{total}} 個檔案中有 {{passed}} 個通過 · 僅測試開啟",
    otherFilesCount:
      "另一組 {{total}} 個檔案中有 {{passed}} 個通過 · 僅測試開啟",
    fileCount: "{{total}} 個檔案中有 {{passed}} 個通過",
    notYetGraded: "尚未評分",
    noLongerAvailable: "不再提供",
    doesNotApply: "不適用",
    native: "原生格式",
    nativeNote: "這是 {{app}} 自己的格式，因此無需評分。",
    weightedOther: "{{app}}：總評是其他各項評分的加權平均。",
    borderline: "臨界",
    borderlineNote:
      "{{column}}（{{app}}）：這項評分處於臨界。略去一輪後，分數介於 {{low}} 至 {{high}} 之間。",
    roundOmitted: "略去一輪",
    rangeTo: "至",
  },
  reviewMods: {
    modsTitle: "模組",
    seeAllMods: "查看所有模組",
    whatAreMods: "什麼是模組？",
    modIntroTarget:
      "在 Agent-Native 桌面應用程式中，你可以請 AI 為 {{name}} 進行修改。若要使用現有的模組，請開啟下方任一模組並在其頁面取得。兩者都需要將 AI 帳戶連接到應用程式。",
    modIntroExisting:
      "開啟下方任一模組，並在 Agent-Native 桌面應用程式中取得。你需要將 AI 帳戶連接到應用程式。",
    modIntroPaused:
      "模組會在已連接 AI 帳戶的 Agent-Native 桌面應用程式中執行。",
    modIntroUnavailable:
      "在已連接 AI 帳戶的 Agent-Native 桌面應用程式中，你可以請 AI 為 {{name}} 進行修改。下方的模組尚未開放安裝。",
  },
  guideSections: {
    appWithMod: "使用 {{mod}} 模組的 {{app}}",
    moreHighlightsOne: "還有 {{count}} 則使用者回報精選",
    moreHighlightsOther: "還有 {{count}} 則使用者回報精選",
    whatPeopleLike: "使用者喜愛之處",
    whatPeopleDislike: "使用者不滿之處",
    faqs: "常見問題",
    sourcePrefix: "來源： ",
    sourcesPrefix: "資料來源： ",
    sourceLink: "來源",
    performanceTitle: "效能表現",
    longerBarsFaster: "長條越長代表速度越快",
    medianLongerBarsFaster: "中位數時間 · 長條越長代表速度越快",
    showAllTimings: "顯示所有計時",
    hideTimings: "隱藏計時",
    speedByTask: "各項任務速度",
    roundOne: "{{count}} 輪",
    roundOther: "{{count}} 輪",
    activeDevelopment: "開發活躍度",
    howWeGradeDevelopment: "我們如何評估開發活躍度",
    devChartAllSameScale:
      "各專案每月公開程式碼變更量，{{period}}，均採用相同刻度。",
    devChartOneLine: "每月公開程式碼變更量，{{period}}。",
    devChartSingleMonth: "公開程式碼變更量，包含自動化變更。",
    devChartMixed: "每月公開程式碼變更量。",
    devChartMixedSameScale: "每月公開程式碼變更量。所有折線圖均採用相同刻度。",
    devChartsFootnote:
      "此圖表統計各專案主分支（main branch）上的變更，包含自動化變更。這不會影響評分。",
    dataAndMethod: "資料與方法",
    secondSource: "第二來源",
    sinceMonth: "自 {{month}} 起",
    changeInPeriodOne: "{{period}} 內的變更",
    changeInPeriodOther: "{{period}} 內的變更",
  },
  gradePreview: {
    can: "{{app}} 能做什麼",
    releases: "{{app}} 的發布歷程：{{summary}}",
    noReleases: "我們尚未找到 {{app}} 的公開發布紀錄。",
    tooFewMonths: "我們無法檢查 {{app}} 每一月份的發布紀錄。",
    noVersions: "我們找不到 {{app}} 附有日期的發布說明。",
    noMonth: "{{app}} 尚無一整月可供檢查的發布紀錄。",
    fewUpdates: "{{app}} 是新產品，我們尚未確認有間隔至少兩週的兩次更新。",
    changes: "每個月 {{period}} 對其公開程式碼的變更，包含自動變更。 ",
    scale: "所有折線圖均採用相同刻度。 ",
    line: "這不影響評等。",
    oneLine: "這條線不影響評等。",
    month: "此數量包含對公開程式碼的自動變更。 ",
    half: "部分支援或模組以一半計算。",
    share: "評等需要 3 份第一手回報。少於 10 份屬小樣本。混合回報以一半計算。",
    noFeatures: "我們尚未檢查足夠多的 {{app}} 功能以便評等。",
    noFiles: "{{app}} 沒有檔案評等。",
    untested:
      "我們以 {{app}} 為基準與其他應用程式比較。由於尚未測試其儲存的副本，它本身並無評等。",
    tested: "我們使用 {{format}} 檔案進行測試。",
    noTimes: "{{app}} 沒有速度評等。",
    separateTimes: "{{app}} 的速度評等源自獨立測試。",
    separateWith: "{{app}} 在一項與 {{others}} 進行的獨立測試中被計時。",
    times: "每項任務的耗時",
    faster: "數值越低表示越快。",
    fewReports: "評等需要 3 份回報。",
    reports: "使用者對 {{app}} 的評價",
    gone: "{{app}} 已不再提供，因此沒有總分。",
    goFeatures: "查看功能表格",
    goCompatibility: "查看檔案測試",
    goPerformance: "查看速度測試",
    goDevelopment: "查看積極開發情況",
    goFeedback: "查看使用者評價",
    fileTestPhotoshop:
      "已發布範本中，有 {{passed}} / {{total}} 在應用程式中及存檔後於 Photoshop 中重新開啟時外觀正確。",
    fileTestVsCode: "我們查找的擴充套件中，有 {{passed}} / {{total}} 可用。",
    importChecksSentence: "{{total}} 項匯入檢查中通過 {{passed}} 項。",
    openingOnlySentence:
      "{{total}} 個檔案中通過 {{passed}} 個，僅測試開啟功能。",
    fileSampleNote: "評等需要 10 個結果明確的檔案。小樣本的確定性較低。",
    reportPositive: "正面",
    reportMixed: "混合",
    reportNegative: "負面",
    feedbackShare: "{{total}} 份回報（{{pct}}% 為正面）",
    feedbackOneReport: "1 份回報",
    feedbackNoReports: "尚無公開回報",
    commercialActive: "成熟的商業產品，仍定期更新。",
    borderlineRange:
      "此評等處於邊界。扣除一輪測試後，分數範圍介於 {{low}} 至 {{high}} 之間。",
    partlyTested: "目前已測試評等項目中的 {{done}} / {{total}} 項。",
    commercialMacOS:
      "老字號商業產品，至今仍定期更新。{{app}} 是 macOS 的一部分，Apple 於 {{date}} 更新了該系統。",
    commercialTinyPNG:
      "老字號商業產品，至今仍定期更新。TinyPNG 於 {{date}} 將其 WordPress 外掛更新至 3.9.1。",
    commercialAutoCAD:
      "老字號商業產品，至今仍定期更新。Autodesk 於 {{date}} 發布了 AutoCAD 2027，之後也已宣布 2027.1 版。",
    commercialSkydive:
      "Skydive 是 ChatGPT for Mac 的一種模式。此評級涵蓋 ChatGPT，其新桌面應用程式於 {{chatgptDate}} 發布。OpenAI 於 {{skydiveDate}} 加入了 Skydive。",
    gradeNoteArc:
      "Arc 在 {{period}} 期間每個月都有發布。它已於 {{date}} 停止服務。",
    gradeNoteSvgEdit:
      "SVG-Edit 的發布記錄顯示，在 {{period}} 之間沒有任何發布。7.5.0 版隨後於 {{date}} 發布。",
    partialOneUnknown:
      "過去 {{counted}} 個月中，至少有 {{released}} 個月出現有日期的發布。我們找不到其中 1 個月的發布日期。",
    partialOtherUnknown:
      "過去 {{counted}} 個月中，至少有 {{released}} 個月出現有日期的發布。我們找不到其餘 {{unknown}} 個月的發布日期。",
    partialManyUnknown:
      "過去 {{counted}} 個月中，至少有 {{released}} 個月出現有日期的發布。我們找不到 {{unknown}} 個月的發布日期。",
    releasesEveryLast:
      "{{app}} 在過去 {{counted}} 個月中的每個月都有公開發布。",
    releasesOfLast:
      "{{app}} 在過去 {{counted}} 個月中，有 {{released}} 個月發布了公開版本。",
    releasesPhotoshopNote:
      "Adobe 稱 27.11 為 9 月版本，但實際發布日期是 {{date}}。",
    releasesOfOneFull:
      "{{app}} 在 1 個完整月份（{{period}}）中，有 {{released}} 個月發布了公開版本。",
    releasesOfShortFull:
      "{{app}} 在 {{counted}} 個完整月份（{{period}}）中，有 {{released}} 個月發布了公開版本。",
    releasesAllFull:
      "{{app}} 在其 {{counted}} 個完整月份（{{period}}）的每個月都有公開發布。",
    releasesOfItsFull:
      "{{app}} 在其 {{counted}} 個完整月份（{{period}}）中，有 {{released}} 個月發布了公開版本。",
    newSinceOnlyMonth:
      "首次發布日期為 {{date}}。截至目前，它唯一的完整月份中已有公開更新。",
    newSinceBothMonths:
      "首次發布日期為 {{date}}。截至目前，它的兩個完整月份都已有公開更新。",
    newSinceAllMonths:
      "首次發布日期為 {{date}}。截至目前，它的 {{counted}} 個完整月份全部都有公開更新。",
    newSinceSomeMonths:
      "首次發布日期為 {{date}}。截至目前，它的 {{counted}} 個完整月份中，有 {{released}} 個月已有公開更新。",
    periodRange: "{{start}} 至 {{end}}",
    periodBetween: "{{start}} 和 {{end}}",
    theGood: "優點",
    theBad: "缺點",
  },
  col: {
    overall: "整體",
    features: "功能",
    compatibility: "相容性",
    performance: "效能",
    userFeedback: "使用者回饋",
    development: "開發",
  },
  status: {
    notTested: "未測試",
    notGraded: "未評分",
    notCompared: "未比較",
    cantTestYet: "目前無法測試",
    tooFewReports: "回饋數量不足",
    notEnoughReviews: "評價還不夠",
    new: "新推出",
    noDatedReleases: "無附日期的發布版本",
    couldntCheck: "無法確認",
    doesNotApply: "不適用",
    noLongerAvailable: "不再提供",
  },
  section: {
    interface: "各應用程式",
    matrix: "功能",
    fileCompatibility: "相容性",
    performance: "效能",
    workflows: "用起來如何？",
    prices: "價格",
    reports: "使用者回饋",
    development: "開發",
    customization: "自訂",
    editorMods: "模組",
    mods: "模組",
    recommendation: "該換用嗎？",
    questions: "常見問題",
    scoring: "我們的評分方式",
  },
  prices: {
    heading: "價格如何？",
    free: "免費",
    freeTier: "有免費版",
    freeNonCommercial: "非商業用途免費",
    freeAppHosted: "應用程式免費，含 10 GB 免費託管空間",
    freeServerExtra: "軟體免費，伺服器另外收費",
    includedWithMac: "Mac 內建",
    unavailable: "無法取得",
    perMonth: "每月 {{price}}",
    perYear: "每年 {{price}}",
    once: "單次付費 {{price}}",
  },
  features: {
    gradedCount: "評分只計入 {{core}} 項核心功能。其餘 {{extra}} 項僅供參考。",
    showAllFeatures: "顯示全部 {{count}} 個功能",
    showAllTasks: "顯示全部 {{count}} 項任務",
    heading: "功能比較",
    feature: "功能",
    supported: "支援",
    partial: "部分支援",
    unavailable: "不支援",
    unverified: "未驗證",
    withMod: "可透過模組",
    showSummary: "顯示摘要",
    seeFullReport: "查看所有功能",
    permalink: "連結至此功能",
    scroll: "左右滑動表格以查看所有應用程式。",
    method: "我們如何檢查功能支援情況",
    diagramTests: "圖表庫結果",
    handsOn: "親自實測",
    source: "來源",
    mod: "模組",
    additionalHeading: "額外功能",
    showFirstFeatures: "顯示前 {{limit}} 個功能",
    showFirstTasks: "顯示前 {{limit}} 個任務",
  },
  psdFidelity: {
    seeAll: "查看全部 {{summary}}",
    resultFiles: "{{count}} 個檔案與結果",
    viewSourceFile: "檢視原始檔案",
    sample: "選擇範例檔案",
    psdHeading: "PSD 相容性",
    exampleScope:
      "在這個獨立範例中，比較一張歐米茄星雲分層照片裡塵埃雲的色彩。",
    omegaName: "歐米茄星雲",
    omegaSourceLabel: "下載 Hubble 專案",
    omegaResultText:
      "隱藏紅色曝光度調整後，兩款編輯器中的暖色塵埃雲都變成了藍色。",
    omegaOriginal: "原圖",
    omegaPhotoCraftMac: "PhotoCraft Mac 版",
    templateMethod:
      "我們從兩個設計網站取得免費的 Photoshop 範本，並以 PhotoCraft 網頁版 0.24.6 與 Compositor 1.9.5 進行測試。我們先比較每個範本在各應用程式與 Photoshop 中的顯示效果，接著在應用程式中做一項編輯、儲存為 PSD，再於 Photoshop 中與在 Photoshop 內直接做相同編輯的結果比較。我們透過腳本確認每項編輯都有保留。兩位 AI 審查者在不曉得圖片出自哪個應用程式的情況下進行比對，意見分歧時由第三位裁定。我們原定測試 20 個範本，但只有 19 個通過檢查。其中一個下載檔案超過我們原本 100 MB 的上限；在其他範本被淘汰後，我們將上限提高至 250 MB 以納入該檔案。PhotoCraft 未通過範本的主要問題：開啟檔案時質感、光澤或陰影遺失或變平淡（3 個），但這三個檔案儲存後的副本在 Photoshop 中看起來都正常。Compositor 未通過範本的主要問題：質感、光線或陰影遺失或變平淡（7 個），以及色彩明顯不同（2 個）。",
    gradeLabel:
      "在 22 個符合比較條件的檔案中，PhotoCraft 通過了 17 個，Compositor 通過了 9 個。其中 5 個在存回後可編輯性降低：色彩調整被移除，或智慧型物件、形狀與填色圖層變成了一般像素。這 {{total}} 個小型範例檔案不計入評分。",
    soloGrade:
      "這 {{total}} 個小型範例檔案不計入評分。儘管大多數匯出結果看起來完全相同或幾乎無異，仍有一個色相/飽和度調整讓粉紅色與綠色區域變成了灰色。",
    soloHandoff:
      "PhotoCraft 儲存的全部 26 個 PSD 都能在 Photoshop 中重新開啟並保留圖層。由於唯一的編輯只是新增空白圖層，這些結果不涵蓋對遮色片、文字或濾鏡的修改。",
    handoff: "兩款 Mac 應用程式比較",
    existing:
      "PhotoCraft 儲存的全部 26 個檔案都能在 Photoshop 中重新開啟。唯一的編輯只是新增空白圖層。圖樣與色相/飽和度調整仍可能造成色偏。",
    breakdown: "PhotoCraft 與 Photoshop 的一致程度如何？",
    uncounted: "這些結果不涵蓋 32-bit 影像或工作區域。",
    identical: "完全相同",
    accepted: "微小差異",
    outside: "較大差異",
    psdGrade: "PhotoCraft · 最大差異",
    compositorPsdGrade: "Compositor · 最大差異",
    pass: "通過",
    fail: "未通過",
    unscored: "未比較",
    rejected: "已拒絕",
    exact: "完全一致",
    sizeDiffers: "尺寸不同",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "我們如何檢查這些檔案",
    compareCode: "像素比對程式碼",
    comparison:
      "PSD 即使看起來正常，仍可能變得較難編輯。要獲得通過，畫面必須在兩款編輯器中都顯示正確，且存回 Photoshop 時保留新增的圖層。",
    compositor:
      "Compositor 無法開啟這 3 個 32-bit 檔案。它對多數變更會顯示警告，略過了亮度/對比、曝光度、負片效果與臨界值圖層，且曲線沒有任何可見效果。",
    posterScope:
      "在其他獨立範例中，Compositor 2.1.1 改變了星雲色彩並裁切了城市名稱，而 1.9.5 在匯出時將海報標題轉成了像素。我們使用 PhotoCraft Mac 版進行城市名稱、遮色片、去背與筆刷的比較。",
    sampleScope:
      "這 26 個開源範例各自只獨立測試單一功能，因此無法反映大型專案的開啟表現。我們在 PhotoCraft 0.24.6 或 Compositor 2.1.1 Mac 版中所做的唯一編輯只是新增空白圖層，並未測試遮色片、文字或濾鏡的修改。",
    exclusions:
      "有 3 個 32-bit 檔案需要不同的色彩比對方式，另有 1 個工作區域匯出的尺寸不同，因此我們排除了這 4 個檔案。",
    photoshopMisses:
      "在 PhotoCraft 中，圖樣與色相/飽和度約有十分之一的像素超出容許範圍。另外 3 個未通過項目涉及遮色片、剪裁與混合模式。",
    omegaResult:
      "隱藏紅色曝光度調整後，Photoshop 與 PhotoCraft Mac 版匯出的歐米茄星雲在每個色版上最多相差 6 個色階。",
    thresholdKey:
      "「通過」或「未通過」下方的數字代表較大的色彩差異，取自應用程式內或儲存後在 Photoshop 開啟的結果。這些範例與上方的作品無關。",
    psdMethod:
      "我們以 0 到 255 的範圍比對每個像素的紅、綠、藍數值。下方的百分比顯示 PhotoCraft 匯出結果中，任一色版差異超過 8 個色階的像素比例。",
    compositorCopies:
      "在相同的 26 個檔案中，Compositor 2.1.1 開啟了 23 個，但略過了亮度/對比、曝光度、負片效果與臨界值圖層，且曲線沒有效果。我們沒有儲存原本就顯示異常的副本。",
    psdFile: "原始 PSD",
    threshold: "PhotoCraft · 超出容許範圍的面積",
    whatWeChecked: "我們的檢查項目",
    switchHeading: "從 Photoshop 轉移到 {{apps}} 時，能保留哪些內容？",
    switchOr: "{{a}} 或 {{b}}",
    switchBring: "轉移內容",
    switchLead:
      "**部分 PSD 設計在其他編輯器中會失去質感、光澤或陰影。** PhotoCraft 與 Compositor 都無法重現所有的 Photoshop 效果。",
    switchRowTemplates: "Photoshop 範本",
    switchLookedRight: "{{total}} 個中有 {{passed}} 個顯示正確",
    switchRowLayer: "在範本中移動或隱藏一個圖層",
    switchKeptEditable: "已保留，仍可編輯",
    switchKeptLessEditable: "已保留，但可編輯性降低",
    switchRow32Bit: "32-bit PSD",
    switchOpenedSmall: "成功開啟我們的小型測試檔案",
    switchDidntOpen: "無法開啟",
    switchNoteWebSamples:
      "**在 PhotoCraft 網頁版（0.24.6）中，22 個小型 PSD 範例有 12 個與 Photoshop 色彩完全一致。** 另有 5 個在每個色版的差異都在 8 個色階以內（共 22 個中有 17 個在此範圍內），已排除 3 個 32-bit 檔案與 1 個裁切不同的檔案；這些範例與上述範本無關。 ",
    switchNoteResultsLink: "查看結果",
    switchNoteBackInPs:
      "**檔案在 PhotoCraft 中看起來不同，存回 Photoshop 後仍可能完全正常。** 全部 23 個 8-bit 範例存回 Photoshop 後都與原檔完全一致。我們在網頁版中只新增了一個空白圖層，全部 26 個檔案重新開啟時都保留了該圖層，以及相同的尺寸、色彩深度與圖層類型。 ",
    switchNoteBackInPsLink: "存回 Photoshop 的檔案",
    photoshopVerdict:
      "**如果你需要熟悉的圖層與快速鍵，請選擇 PhotoCraft。** 你可以將含圖層的 PSD 寄回供修改，但請先在 Photoshop 中確認。\n\n如果你偏好較簡潔的工作區，且通常只需交付最終成品圖，可以在 Mac 上選擇 Compositor 進行快速編輯。需要濾鏡與腳本時，請選擇 GIMP。\n\n當客戶需要 PSD 的每個部分都保持可編輯，或團隊仰賴外掛程式、動作或可重複使用的智慧型物件樣機時，請保留使用 Photoshop。",
    furtherReading: "延伸閱讀",
    viewSources: "檢視來源",
    hideSources: "隱藏來源",
    voiceLabel: "在兩款編輯器中測試名片樣機",
    voiceBody:
      "在 Polygonus 的測試中，PhotoCraft 儲存檔案後，Photoshop CC 2015 仍能編輯其中的文字與智慧型物件。但在 PhotoCraft 0.23.1 內編輯文字會重設其樣式。",
    source0: "PhotoCraft 的 PSD 相容性測試",
    source1: "PhotoCraft 的外掛程式與格式缺口",
    source2: "以 PhotoCraft 0.15.1 在 Photoshop 中重新開啟的測試",
    source3: "Adobe 智慧型物件指南",
    source4: "Photoshop 批次處理",
    source5: "Adobe 方案與定價",
  },
};

export default messages;
