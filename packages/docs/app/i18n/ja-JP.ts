import type { PluralLocaleMessages } from "./en-US";
import howto from "./guides/ja-JP/howto.json";
export { default as about } from "./guides/ja-JP/app-about.json";
export { default as modBenefits } from "./guides/ja-JP/mod-benefits.json";

const jaJP = {
  alternatives: {
    intro:
      "今のアプリから乗り換えるなら、どれが合うでしょうか？ 機能や対応ファイル形式を比べ、作業の進め方がどう変わるかを確認できます。",
    linkTitle: "{{product}} の代替アプリ",
    hub: "無料の代替アプリ",
    title: "{{product}} に代わるオープンソースアプリ",
    compareApps: "アプリを比較",
    guideTitle: "2027年版 {{product}} のおすすめ無料代替アプリ",
    workflow: "できること",
    compare: "比較する",
    diagram: {
      title: "tldraw と Excalidraw の比較",
      test: "クリップボードの互換性",
      steps:
        "どちらかのファイルを対応するエディターで開き、「Triage」の枠をドラッグしてみてください。2 本の矢印が一緒に動くはずです。Excalidraw から tldraw に 3 つの枠をコピーし、両方の図を保存して開き直しました。3 つのラベルはすべて残り、枠を 130 px 動かすと矢印も 2 本とも追従しました。",
      colors: "塗りつぶしの色",
      fix: "青、紫、緑の塗りつぶしが tldraw ではすべてグレーになりました。Excalidraw で塗りつぶしの色だけを変えて再度コピーすると、今度は 3 色を区別できました。色で状態を示す場合は、ラベルも残しておきましょう。",
      original: "Excalidraw の元の図",
      imported: "tldraw に貼り付けた後",
      retry: "配色を変えた後",
      files: "2 回目のファイルを両方ダウンロード",
      method:
        "Excalidraw 0.18.1 と tldraw 5.7.0 をローカルで実行し、ブラウザーでの貼り付けをシミュレートしました。結果はバージョンによって異なる場合があります。",
      download: "{{file}} をダウンロード",
    },
    trials: {
      granola:
        "Meetily、Anarlog、Yogurtは、自分のパソコン上で通話を要約できます。まず短い練習用の通話を録音し、名前と日付を確認してください。",
      "wispr-flow":
        "LinuxテストではHexはカーソル位置に貼り付け、不要な言葉を取り除き、オフラインでも動作し続けました。Handyはシンプルなオフライン音声入力で、OpenWhisprは整形と翻訳を加えます。どのアプリを選ぶ場合も、同じ名前と同じ文を各アプリで話し、語彙に追加した名前も含め、書かれた名前を確認してください。",
      "openai-skydive":
        "Mac では、Freefall が無料で Skydive に最も近づきます。Opensky、DeskDive、LocalDive はさらに確認が必要です。どちらを試しても、小さなことから始めてファイルを開き、正しいか確かめてください。",
      tldraw:
        "チームでアイデアをさっと描くなら、エンドツーエンド暗号化に対応した Excalidraw のリアルタイム共同編集が便利です。複数の図を 1 つのファイルにまとめ、ページごとに整理するなら tldraw が向いています。",
      "google-docs":
        "WordCraft でコピーを開き、変更履歴を使って校正します。共同編集が必要なら、移行前にリアルタイムで編集できるか確認してください。",
      outlook:
        "MailCraftはメール、予定、連絡先、タスクを1つのウィンドウにまとめます。browser editionはオフラインのサンプル受信トレイを開くので、アカウントを接続せずにレイアウトを調べられます。Macでは、GetでMac editionが構築されます。",
      figma:
        "既存の Figma ファイルを OpenPencil で開きます。共有ライブラリを移す前に、FigCraft で 2 つの画面をつないで操作できるプロトタイプを作りましょう。",
      "google-photos":
        "Linux x64 でアルバムを作成し、タイムラインとお気に入りを確認してください。",
      finder: "写真フォルダーを開き、タイルとリストを切り替えてください。",
      sibelius: "短い楽譜を入力し、再生と記譜を確認してください。",
      superhuman: "キーボードでスレッドを整理し、もう一度探してみましょう。",
      "apple-notes": "メモを3件タグ付けし、本文の単語で検索しましょう。",
      chatgpt: "自分のモデルを接続し、よく使う質問への回答を比べましょう。",
      arc: "ワークスペースを2つ開き、再起動後に戻るタブを確認しましょう。",
      dropbox:
        "端末2台でテスト用フォルダを同期し、片方をオフラインにしましょう。",
      pitch: "Reactで作った対話型スライドを本番の画面に映しましょう。",
      typora:
        "Markdownの表とコードブロックを編集しながらプレビューを確認しましょう。",
      "google-chrome":
        "トラッカーをブロックした状態でログインや決済画面を確認しましょう。",
      onenote:
        "NoteCraftのノートは、お使いのコンピューターのアプリ内に保存されます。",
      "google-sheets":
        "数式とフィルターを試しましょう。この版のUniverはExcelの入出力に対応していません。",
      "vs-code":
        "VS Code (OSS) では Git とターミナルを同じウィンドウで使えます。必要な拡張機能は Open VSX で探せます。Apple シリコン搭載の Mac では、Vim の操作に対応した Lapce や、Swift で作られたネイティブ UI の CodeEdit も選べます。",
      warp: "ターミナルを分割し、両方で普段のショートカットを試しましょう。",
      "claude-code":
        "モデル提供元に接続し、小さな修正を頼んで差分を確認しましょう。",
      manus:
        "チャンネルや定期実行を有効にする前にローカルセッションを確認しましょう。",
      conductor: "ファイルを1つ修正させ、説明とGitの差分を照合しましょう。",
      "dbdiagram-io":
        "テーブルを2つ関連付け、生成されたSQLの外部キーを確認しましょう。",
      tableplus:
        "DBeaverで読み取り専用のクエリを試し、列の型を確認しましょう。",
      amplitude:
        "PostHog Cloudのプロジェクトを接続し、同じ期間のファネルを比べましょう。",
      omnigraffle: "DOTグラフに枝を追加し、自動配置を確認しましょう。",
      midjourney:
        "サンプルを実行し、画像生成に必要なモデルとメモリを確認しましょう。",
      "final-cut-pro":
        "2方向から撮影したインタビューを編集し、切り替え時の音声の同期を確認しましょう。",
      "ableton-live":
        "ビートと旋律を重ね、ループの切れ目で音が途切れないか聞きましょう。",
      photoshop:
        "レイヤー付き PSD のコピーでマスクを編集し、開き直して境界と合成結果を比べます。",
      illustrator:
        "複合パスのロゴで、印刷サイズの曲線と 16 ピクセルのアイコンを確認します。",
      notion:
        "ノートとデータベースでプロジェクトを再現し、レコードの関連付けとチームの権限を確認します。",
      capcut:
        "音楽に合わせて縦動画を編集し、スマホで構図と音のずれを確認します。",
      gmail:
        "Gmail アカウントはそのまま使います。既存のスレッドに返信し、両方で送信済みメールを確認します。",
      "google-calendar":
        "Google アカウントはそのまま使います。次回の定例会議の時刻を両方のカレンダーで複数の時間帯にわたって比べます。",
      miro: "同僚と決定木を描き、手描きとテキストで編集できる図のどちらが必要か確認します。",
      "premiere-pro":
        "会話と音楽のある場面を編集し、カットごとに音のずれを確認します。",
      pixelmator: "人物写真でマスク編集と RAW の色調整を比べます。",
      lightroom: "逆光の RAW 写真を現像し、暗部の細部と肌の色を確認します。",
      "after-effects":
        "短いタイトル映像を作り、背景動画に重ねてタイミングと透明度を確認します。",
      indesign:
        "段をまたぐ見出しのある見開きを作り、校正刷りで改行、塗り足し、余白を確認します。",
      acrobat:
        "PDF のコピーで 2 ページを移動し、リンク、文字選択、保護設定を確認します。",
      powerpoint:
        "独自フォントとグラフを使ったスライドを作り、本番の画面で改行を確認します。",
      excel:
        "数式付きのシートをコピーし、入力値を変えて合計、日付、丸めを比べます。",
      word: "見出しと表を含む文書を整え、別のパソコンで改ページとフォントを比べます。",
      todoist:
        "期限の異なる作業を 3 件登録し、作業時間を計って翌日への繰り越しを確認します。",
      loom: "短い操作説明を録画し、小さな文字、マイクの音質、リンクの閲覧権限を確認します。",
      cursor:
        "テスト用プロジェクトで小さな変更を依頼し、差分を確認してテストを実行してから承認します。",
      datagrip:
        "サンプルのデータベースに読み取り専用で接続し、クエリ結果と列の型を比べます。",
      lucidchart:
        "一対多の関係を描き、編集可能な図、SQL、テキストのどれが必要か判断します。",
      tinypng: "透過ロゴと写真を圧縮し、容量を比較して原寸で輪郭を確認します。",
      audition:
        "背景音に声を重ねて録音し、ヘッドホンで音割れや不自然な切り替わりを確認します。",
      autocad: "寸法入りの部品図を作り、印刷して単位、寸法、縮尺を確認します。",
      solidworks:
        "穴が 2 つある金具を作り、寸法を変えて拘束が保たれるか確認します。",
      "substance-3d-painter":
        "UV の継ぎ目をまたいで描き、複数の角度から確認します。",
      "substance-3d-designer":
        "繰り返し模様の素材の縮尺を変え、照明を変えて継ぎ目を確認します。",
    },
  },
  guides: {
    mods: "Mod",
    appTitle: "デスクトップアプリを使ってみる",
    appIntro:
      "Apple シリコン搭載の Mac で FigCraft を試しましょう。AI プロバイダーに接続せずに描画と保存ができます。",
    install: "Agent-Native をインストール",
    installBody:
      "ダウンロードした DMG を開き、Agent-Native を「アプリケーション」にドラッグして起動します。設定を省くには Set up later、Start without an agent の順に選びます。",
    open: "FigCraft を開く",
    openBody:
      "「アプリと Mod」（以前のバージョンでは「Store」）を開き、FigCraft を探して Get を選びます。My Apps から開き、新規ファイルに長方形を描きます。",
    save: "保存して開き直す",
    saveBody:
      "⌘S を押し、フォルダを選んで保存します。キャンセルしたら再度 ⌘S を押します。ファイルを閉じ、File → Open で図形を確認します。",
  },
  store: {
    howto,
    comfyResizeAlt:
      "ComfyUI のサイズ変更ステップと、その横に表示された縮小後の蝶の写真",
    comfyResizeCaption:
      "ComfyUI で蝶の写真のサイズを変更し、結果を表示しています。モデルは使用していません。",
    codeServerPromoAlt:
      "VS Code (OSS) で pricing.ts に「export const dayPassFee = 15;」と入力します。",
    t3PromoAlt:
      "T3 Code が trail-log プロジェクトにテストを追加して実行し、4 件すべてが合格したことを示しています。",
    photocraftPromoAlt:
      "PhotoCraft で Curves を調整して山の写真全体を明るくし、その後元の明るさに戻している様子。",
    figcraftPromoAlt:
      "FigCraft で灯台の写真が Pacific Light レイアウト全体に広がり、続いて角が丸められる様子。",
    hyperframesPromoAlt:
      "タイムラインを表示した状態で、HyperFrames のスタータープロジェクト「My first video」をスクラブしている様子。",
    opencodePromoAlt:
      "架空の小さなプロジェクト trail-log を開いた OpenCode。メッセージ欄に @src と入力すると src フォルダとその TypeScript および CSS ファイルが一覧表示され、リストがスクロールした後に欄がクリアされます。",
    clipsChaptersAlt:
      "Clips の「Copy chapters」Mod に表示された 5 つのチャプターのタイトルと開始時刻。",
    clipsLoopAlt:
      "Clips の「Loop selection」Mod で文字起こしの選択部分を繰り返し再生している様子。",
    cliDesktop: "Agent-Native デスクトップ版",
    cliDownload: "{{platform}} 版をダウンロード",
    cliTitle: "アプリを改造する 3 つの方法",
    cliBody:
      "デスクトップアプリで Mod を選んで「入手」をクリックするか、ターミナルでコマンドを実行するか、コーディングエージェントに an-mod スキルでの適用を依頼します。",
    cliSetup: "スキルと CLI のガイドを読む",
    cliTerminal: "ターミナル",
    cliSkills: "エージェントスキル",
    optionalMod: "オプションのMod",
    macApp: "Mac版アプリ。",
    openCodeFiles:
      "OpenCode で @src と入力すると、会話に追加できるファイルが表示されます。",
    t3Tests:
      "空のリストのテストを追加すると、T3 Code は全4件のテストが成功したと表示します。",
    exampleAnswer: "回答は例です。",
    fullComparison: "詳しい比較を見る",
    modsIntro:
      "Mod を使うと、機能を追加したり、アプリの見た目や動作を変えたりできます。",
    modsDescription:
      "アプリや作業から Mod を探し、変更内容を確認して Agent-Native で開けます。",
    modsWhat: {
      heading: "アプリを自分好みに変えよう",
      intro:
        "写真をもっと大きく表示したい、エディターにツールを追加したい。そんなときは下から Mod を選ぶか、AI エージェントに作成を頼めます。",
      all: "すべて",
      title: "Mod でオープンソースアプリをカスタマイズ",
      body: "ほかの人が作った Mod を追加することも、変えたい点を説明してエージェントに作ってもらうこともできます。Mod はいつでも削除でき、自分の Mod を共有してほかの人に使ってもらうこともできます。Mod は、「アプリと Mod」にある無料のオープンソースアプリの多くで使えます。",
      developers:
        "開発者向けに言えば、アプリのソースコードの変更を扱うパッケージマネージャーのようなものです。",
      guide: "Mod の仕組み",
      darkroomBefore:
        "山の湖の写真。上にメニュー、右側に固定されたパネルが並んでいます。",
      darkroomAfter:
        "同じ写真がウィンドウ全体に広がり、カラーパネルとツールが上に浮かんでいます。",
      with: "{{app}} + Mod「{{mod}}」",
    },
    univerLimit:
      "このバージョンの Univer は Excel ファイルの読み込みと書き出しに対応していません。",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "被写体の切り抜き",
        workflow:
          "macOS 14 以降で Apple の被写体検出を使って背景を削除したり被写体を選択したりできます。",
        alt: "被写体の切り抜き",
      },
      "lightcraft-darkroom": {
        task: "Darkroom テーマ",
        workflow:
          "「表示」→「外観」で Darkroom を選び、フローティングパネルと細いツールバーを使えます。",
        alt: "Darkroom テーマ",
      },
      "figcraft-pdf-page-order": {
        task: "PDF のページ順",
        workflow:
          "「ファイル」でキャンバス上のフレームを移動せずに PDF の順序を変更します。",
        alt: "PDF のページ順",
      },
      "thread-notifications": {
        task: "スレッドごとの通知",
        workflow:
          "スレッドを右クリックして、その会話だけに通知、サウンド、ミュートを設定します。",
        alt: "スレッドごとの通知",
      },
      "thread-compaction": {
        task: "エージェントが覚えておく内容を選ぶ",
        workflow:
          "スレッドを右クリックし、Compaction → Loop を選びます。毎回スレッドのメモから始まります。ループアイコンでメモを編集できます。履歴はすべて閲覧できます。",
        alt: "Compaction メニューの Standard、Eager、Stateless、Loop のうち Loop が選択されています。",
      },
      captains: {
        task: "エージェントに役割を割り当てる",
        workflow:
          "サイドバーでキャプテンを作成し、仕事を説明します。キャプテンを開くと会話を再開したり、作成済みのスレッドを探したりできます。",
        alt: "T3 Code のスレッドの上に並ぶキャプテンのドット絵。",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "対応が必要な作業を一覧する",
        workflow:
          "ホームで質問への回答、失敗した処理の確認、チャットの再開ができます。Customize Foyer でカードや壁紙を選べます。Fleet とライブアクティビティも含まれます。",
        alt: "受信トレイと最近のチャットが並ぶホーム画面",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "キャンバスにチャットを並べる",
        workflow:
          "検索欄の横の Fleet を開き、関連するカードをドラッグしてまとめます。Live で絞り込み、タイトルをクリックするとチャットが開きます。",
        alt: "1 台のマシンにつながる 6 枚のチャットカード",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "エージェントが読み書きしたファイルを追う",
        workflow:
          "チャットの波形アイコンをクリックし、Touched でファイルを選ぶと履歴が開きます。Files の Follow をオンにするとフォルダの移動を追えます。",
        alt: "チャットの横に表示された編集済みファイル 3 件",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "T3 Code をコンパクトなガラス調ワークスペースに",
        workflow:
          "チャットを既定でコンパクトな1行表示にし、/ メニューでスキルを先頭に表示します。完了したチャットは確認後にアーカイブできます。ワークスペースパネルと画像スイッチャーを含みます。",
        alt: "ローンチチェックリストのチャットと、ワークスペース詳細付きのコンパクトなスレッド。",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "ワークスペース詳細と使用量を1つのサイドパネルに集約",
        workflow:
          "標準のスレッド詳細コントロールから J3 風のコンパクトな右サイドパネルを開き、ワークスペース詳細と使用量をまとめて確認できます。不要なセクションは折りたためます。",
        alt: "サイドパネルに表示されたワークスペース詳細と使用量。",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "グループ内の画像を直接切り替える",
        workflow:
          "デスクトップ版 T3 Code で画像グループを開き、プレビュー下の名前付きボタンから見たい画像へ直接移動できます。矢印キーでの切り替えもそのまま使えます。",
        alt: "Dusk.png と Sunrise.png の間で Glacier.png が選択されています。",
      },
      "actual-budget-check-balances": {
        task: "YNAB の書き出しファイルを読み込む前に確認する",
        workflow:
          "Import my budget → nYNAB → Check balances without importing を選び、プランの JSON ファイルを指定します。記録された残高と取引の合計が違う口座は、Different と表示されて先頭に並びます。合計には未来の日付の取引も含まれるため、書き出した日が原因で差が出ることもあります。前の画面に戻ってファイルを選び直すまで、何も読み込まれません。",
        alt: "Check balances の画面に3つの口座が並び、Everyday Card は Different、ほかの2つは Matches と表示されています。",
      },
      "actual-budget-find-repeats": {
        task: "二重に入力したかもしれない支払いを探す",
        workflow:
          "口座を開いて検索とフィルターを解除し、口座のメニューから Find possible duplicates を選びます。支払先、日付、金額が同じ支払いや入金が上下に並びます。同じ内容の取引が両方とも正しい場合もあるので、削除する前にメモを確認します。編集した後は、もう一度実行します。",
        alt: "Everyday Card で、映画館、ガソリンスタンド、食料品店への同じ支払いが3組表示されています。",
      },
      "mailcraft-split-inbox": {
        task: "MailCraft のサンプル受信トレイで別々のタブを試す",
        workflow:
          "サンプル受信トレイで By Date メニューを開き、Split inbox を選択します。メッセージの上部で Direct と Lists を切り替えます。Esc を押すと、サンプルメッセージを移動せずにすべてまとめて再表示できます。",
        alt: "MailCraft のサンプル受信トレイ。Direct タブに同僚からのメッセージが並び、ニュースレターは表示されていない。",
        detailAlt:
          "同じ受信トレイの Lists タブ。ニュースレターと自動通知が並んでいる。",
      },
      "figcraft-swatch-pinning": {
        task: "ブランドカラーをワンクリックで使えるようにする",
        workflow:
          "レイヤーを選択して、その Fill のカラーピッカーを開きます。色見本を右クリックして Pin swatch を選びます。固定した色見本は先頭に移動し、ここにあるティール、インディゴ、赤のように枠線が付きます。色見本をクリックすると適用されます。固定を解除するには、右クリックして Unpin swatch を選びます。",
        alt: "カラーピッカーのグリッドの先頭に、枠線の付いた固定済みの色見本が 3 つ並び、Pin swatch のメニューが開いています。",
      },
      "figcraft-export-presets": {
        task: "ポスターを 3 つの PNG サイズで書き出す",
        workflow:
          "Festival poster を選択して、Export の横の + をクリックします。Presets を開いて PNG 1x, 2x, 3x を選びます。3 つの行が追加され、大きいサイズには @2x と @3x の接尾辞が付きます。Export Festival poster をクリックします。このセットを取り除くには、チェックの付いた項目をもう一度選ぶか、直前の選択を元に戻します。",
        alt: "Festival poster が選択され、閉じた状態の Presets ボタンの下に、1x、2x、3x の PNG 書き出し行が並んでいます。",
      },
      "code-server-modern-workbench": {
        task: "エディターを離れずに関数について質問する",
        workflow:
          "welcome.ts の 24〜27 行目を選択して Cmd+K（Windows と Linux では Ctrl+K）を押します。質問を入力し、@welcome.ts:24-27 のラベルを確認してから Return を押します。質問が入力された状態で Agents パネルが開くので、そのまま送信できます。Esc を押すと入力欄が閉じます。",
        alt: "ハイライトされた関数の上に質問の入力欄があり、@welcome.ts:24-27 のラベルが付いています。",
      },
      "excalidraw-select-branch": {
        task: "リリースパイプラインのフローチャートで 1 つの分岐をまとめて動かす",
        workflow:
          "Staging Build の箱を右クリックして「分岐を選択」を選びます。Staging Build、Canary 10%、Prod Release と、それらをつなぐ矢印がまとめて選択されます。分岐を空きスペースへドラッグすると、Preview Deploy の分岐はその場に残ったまま、CI Checks からの矢印もつながった状態を保ちます。選択部分の色を変えたり、移動を元に戻したり、キャンバスの何もない場所をクリックして選択を解除したりもできます。",
        alt: "Excalidraw の CI/CD Release Pipeline フローチャートで、Staging Build、Canary 10%、Prod Release とそれらをつなぐ矢印が 1 つの分岐として選択され、Preview Deploy の分岐の下へまとめて移動しています。",
      },
      "excalidraw-insert-equation": {
        task: "標準偏差の式をボードに載せる",
        workflow:
          "ツールバーの「その他のツール」を開いて、Equation を選びます。LaTeX の欄にある例を下のサンプルに置き換えます。プレビューが表示されたら、Enter を押します。σ、長い平方根、i = 1 から N までの総和を含む式がボードに配置されます。何も追加せずに欄を閉じるには、「キャンセル」をクリックします。",
        alt: "Population standard deviation というタイトルの暗い Excalidraw のボードで、点数についての青い問いの下に、シグマを求める平方根の式が大きく組まれています。",
      },
      "squoosh-crop-freely": {
        task: "山の写真を尾根に合わせて切り抜く",
        workflow:
          "Edit パネルで Crop をクリックします。枠の角や辺をドラッグして尾根に合わせるか、枠の内側をドラッグして移動します。枠の外側でドラッグすると、新しい枠が描かれます。下に表示されるサイズ（例: 640 × 440 px）を確認します。Apply をクリックすると左右の両方が切り抜かれます。Esc を押すと写真は元のままになります。写真全体に戻すには、もう一度 Crop をクリックし、続けて Reset、Apply の順にクリックします。",
        alt: "Squoosh で尾根の一部に切り抜かれた山の写真。Edit パネルの Crop の横に 640 × 440 と表示されています。",
      },
      "photocraft-keep-the-warp": {
        task: "ゆがんだ画像を置き換えて曲がりを保つ",
        workflow:
          "PSD を開き、ゆがんだスマートオブジェクトを選択して「コンテンツを置き換え」を選びます。新しい画像を選ぶと同じカーブに沿います。元に戻すと前の画像に戻り、やり直すと新しい画像に戻ります。PSD を保存して開き直しても曲がりは残ります。この例の波形には 4×2 のワープメッシュを使っています。",
        alt: "PhotoCraft で、ゆがんだスマートオブジェクトの「コンテンツを置き換え」後も、緑と金の星雲が同じ波に沿います。",
        beforeAlt: "Mod なしでは、Sheet レイヤーの新しい星雲は平らになります。",
      },
      "photocraft-smooth-brush": {
        task: "目立つ角の少ない素早い曲線を描く",
        workflow:
          "小さなブラシで素早く曲線を描き、元に戻します。MOD をオンにした場合とオフにした場合で同じ軌跡を描いてみてください。オンにすると、曲がり角がより丸く見えました。",
        alt: "PhotoCraft で、小さなブラシでモンタラ灯台の写真の空に素早く描いた黒い筆記体風のカーブです。Smooth brush では曲線がより滑らかになります。",
        beforeAlt:
          "Smooth brush のない PhotoCraft では、同じ黒いカーブがマウス位置のつながる部分に角を示します。",
      },
      "photocraft-turbo": {
        task: "PSDの読み込み、PNGの書き出し、画像のサイズ変更を高速化",
        workflow:
          "レイヤー付きPSDの読み込み、レイヤー合成、PNGの書き出し、バイキュービック法によるサイズ変更を高速化します。 グラフは別の画像の結果です。Turboは同じピクセルの行を再利用するため、繰り返し模様では通常の写真よりも効果が大きくなります。",
        alt: "Chromeで4,400万画素の写真を縮小。PhotoCraftは2.29秒、Turboは1.06秒。",
        detailAlt:
          "繰り返し模様での所要時間はPhotoCraft、Turboの順に、PSDの読み込みが1.75秒と0.73秒、PNGの書き出しが2.04秒と0.53秒、縮小が2.22秒と0.51秒。",
        actionAlt:
          "画像サイズで縦横比を固定し、3,840 × 2,880ピクセルとバイキュービック法を選択。",
      },
      "photocraft-check-fringes": {
        task: "切り抜きの縁に出たハローを見つける",
        workflow:
          "Select and Mask の View Mode で Check fringes にチェックを入れます。この海岸の切り抜きでは「24 light · 0 dark halo regions」と表示されます。一覧で「Light halo · 1140 px」をクリックすると、その縁がズーム表示されます。Check fringes のチェックを外すと、元の表示に戻ります。このチェックでピクセルが編集されることはありません。",
        alt: "PhotoCraft の Select and Mask で Check fringes をオンにした画面です。暗いマット上にカメラの切り抜きがあり、ハローの領域がシアンとマゼンタの枠で囲まれ、領域の一覧が表示されています。",
      },
      "lightcraft-focus-peaking": {
        task: "どのディテールがシャープに写ったか確認する",
        workflow:
          "写真を Loupe で開き、View → Loupe Overlay → Focus Peaking を選びます。木々の輪郭や水面の反射のうち、特にシャープな部分がアンバー色のマークで示され、ぼけた部分には何も付きません。Esc を押すとオフになります。写真とその編集内容は変わりません。",
        alt: "湖に映る常緑樹の風景写真を LightCraft で開いた画面で、木々の輪郭と水面の反射にアンバー色のピーキングのマークが付いています。",
      },
      "lightcraft-blink-compare": {
        task: "山の写真の 2 つのバージョンを切り替えて見比べる",
        workflow:
          "2 枚の写真を選択した状態で View → Compare を選び、続けて View → Before/After → Blink Compare を選びます。2 枚が同じ位置で交互に入れ替わり、表示中の写真の名前がラベルに出ます。この例では「Candidate · Matterhorn.png」です。稜線と雲にずれがないか注意して見ます。Esc を押すと左右に並べた表示に戻ります。点滅表示でレーティングや編集内容が変わることはありません。",
        alt: "LightCraft の 1 つの画面に紫の花の写真が 1 枚表示され、Candidate · LC01249.JPG というラベルが付いています。下のフィルムストリップには、その写真の 2 つのバージョンが並んでいます。",
      },
      "vectorcraft-compare-gaps": {
        task: "1 列の中で間隔がずれたバッジを見つける",
        workflow:
          "中央の列にある 6 個のバッジを選択し、Object → Align → Compare Gaps を選びます。広すぎる間隔がオレンジの帯で塗られ、「Gap 48 px, typical 24 px」というラベルが付きます。ステータスバーには、5 か所ある間隔の 4 番目だと示されます。Esc を押すと帯が消えます。図形と選択状態は元のままです。",
        alt: "VectorCraft で色の付いた 6 枚のタイルが 1 列に選択され、広い間隔の 1 か所に Gap 48 px, typical 24 px というラベルの付いたオレンジの帯があります。",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "PNG を書き出す前に半ピクセルの端を見つける",
        workflow:
          "何も選択していない状態で File → Export → Flag Fractional Edges を選ぶと、図面全体が確認されます。この例では、ステータスバーに「3 objects have fractional edges at 1x」と表示されます。ステータスバーにポインターを重ねると一覧が出ます。「Cafe: left, right 0.5 px」のように、ラベルが問題の箇所を示します。何も移動されません。Esc を押すとマークが消えます。",
        alt: "VectorCraft に色付きのアイコンバッジが 3 列に並び、そのうち 3 個にオレンジの破線の輪郭と端の端数を示すラベルが付いています。",
      },
      "squoosh-presets": {
        task: "Web ページのバナー用に写真を軽くする",
        workflow:
          "写真を開いて、Compress の横のメニューから Web hero を選びます。Squoosh が品質 48 の AVIF に切り替わり、2.85 MB の灯台の写真は 212 kB まで小さくなります。Avatar は品質 80 の WebP を使い、406 kB になります。木々の上で境界線をドラッグして細部を比べます。Quality スライダーを動かすと、メニューの表示は Custom に変わります。",
        alt: "Squoosh のレッサーパンダの写真で Web hero レシピが選ばれ、品質 48 の AVIF で、ファイルは元より 82% 小さくなっています。",
      },
      "openpencil-preview-breakpoints": {
        task: "ショップページがスマートフォンにどう収まるか確認する",
        workflow:
          "ページを含むフレームを選んで View → Preview breakpoints を選びます。ショップページが 390、768、1280 ピクセルの幅で表示されます。4 つの商品は、デスクトップでは 1 行に並び、タブレットでは 2 行になり、スマートフォンでは 1 列に縦積みされます。それぞれの幅で Add to bag ボタンを確認してから、Esc を押して編集に戻ります。",
        alt: "会計ページが 390、768、1280 ピクセルのスマートフォン、タブレット、デスクトップ幅で横に並んでいます。",
      },
      "excalidraw-code-window": {
        task: "図の横に関数を表示する",
        workflow:
          "ツールバーのコードウィンドウボタンをクリックします。サンプルコードの入ったダークウィンドウが、ボードの空いている場所に現れます。この例では API Request Pipeline の図の Auth Middleware の下です。コードをダブルクリックしてすべて選択し、verifyToken のような自分の関数に置き換えます。Esc を押して入力を終えると、シンタックスカラーが表示されます。ウィンドウを削除するには、選択して Delete を押します。",
        alt: "Client Request、Rate Limiter、Auth Middleware、Orders API を描いた Excalidraw の API Request Pipeline の図の下に、verifyToken 関数を表示したダークテーマの TypeScript コードウィンドウがあります。",
      },
      "photocraft-history-wipe": {
        task: "編集結果を元の写真と比べる",
        workflow:
          "History パネルを開きます。上部のリストでは、最初はファイルを開いた時点のスナップショットが選ばれています。Pin Wipe をクリックします。左側には青緑と黄色の元のポスター、右側には白黒のポスターが表示されます。タイトルの上でハンドルをドラッグして、文字の見え方を比べます。Esc を押すと比較が閉じ、編集内容はそのまま残ります。",
        alt: "PhotoCraft のサーフ映画のポスターが境界線で分割され、左に青緑と黄色の元の画像、右に白黒に編集した画像が表示されています。",
      },
      "excalidraw-slides": {
        task: "ホワイトボードから製品リリースを発表する",
        workflow:
          "ボードのうち見せたい部分を、それぞれフレームで囲みます。メニューから「Present frames」を選ぶか、Alt+P（Mac では Option+P）を押し、矢印キーまたは隅の矢印でフレーム間を移動します。このリリース資料にはフレームが 3 つあり、Q2 Launch Roadmap、Release Architecture と進んで 3 / 3 の Rollout Gates に到達します。特定のスライドから始めるには、先にそのフレームを選択します。Esc を押すとボードに戻ります。",
        alt: "3 枚中 3 枚目のプレゼンテーションフレームに、10% Canary、50% Cohort、100% GA のチェックポイントを備えた Rollout Gates と、隅の 3 / 3 カウンターが表示されています。",
      },
      "photocraft-darkroom": {
        task: "写真の色に集中する",
        workflow:
          "Darkroom Layout で写真自体を見ながら色の調整を判断します。Color & Tone で範囲を選んで、彩度スライダーを少しずつ動かします。空だけでなく山の影にも目を向けて、濃い青で岩の細部がつぶれないようにします。",
        alt: "Layers パネルと Color Adjustments パネルの間にある PhotoCraft のキャンバスを埋める山湖の写真。",
      },
      "appflowy-export-markdown": {
        task: "ノートのフォルダーを Markdown で書き出す",
        workflow:
          "ページやスペースの横のメニューから Export Markdown を選びます。新しいフォルダーの保存先を選んで、テキストエディターで見出しやリストやコードブロックを確認します。ワークスペース全体なら Settings の Manage data から始めます。データベースと添付ファイルは AppFlowy に残ります。",
        detailAlt:
          "Markdown のファイルツリーの横に Release plan.md が開き、書き出したチェックリスト、展開計画の表、コードブロックが表示されています。",
        alt: "リリース計画とチェックリストと表の横にある Export Markdown コマンド。",
        link: "ノートのまとまりを書き出す方法について語る AppFlowy ユーザー",
      },
      "dbeaver-copy-mermaid": {
        task: "データベース図を README にコピーする",
        workflow:
          "DBeaver のデータベースナビゲーターで関連テーブルを選んで右クリックし、Copy Mermaid を選びます。貼り付ける前に生成された Markdown と図を見比べます。列が変わったら図をテキストとしてコードの隣で編集できます。",
        detailAlt:
          "DBeaver で顧客、注文、領収書の関係図と Mermaid コードが並び、クリップボードへのコピー完了を知らせるメッセージが表示されています。",
        alt: "Teams と projects と milestones が外部キーでつながり、横に Mermaid ソースがある画面。",
        link: "DBeaver に Mermaid 図を求めるリクエスト",
      },
      "excalidraw-highlight-words": {
        task: "段落の一部をハイライトする",
        workflow:
          "テキストボックスをダブルクリックして、「before Friday deploy」や「Session Cache」など目立たせたい単語だけを選びます。左パネルの Highlight から色を選びます。締め切りが変わったらその文をその場で直します。ハイライト内をクリックすると、段落の残りを動かさずに色を変えたり消したりできます。",
        alt: "Excalidraw の Auth & Session Architecture の図にある 1 つのメモの中で、「before Friday deploy」が黄色、「Session Cache」が緑色でハイライトされています。",
        link: "単語レベルのハイライトを求めた Excalidraw ユーザーの声",
      },
      "excalidraw-run-diagram": {
        task: "写真アップロードの流れをたどる",
        workflow:
          "Originals をクリックし、横に表示される再生ボタンを押します。光の点が矢印に沿って進み、Upload topic で分かれて Gallery と Photo index に届きます。Gallery に向かう矢印の先を Review までドラッグし、もう一度再生します。今度は Review に届きます。途中で止めるには Escape キーを押します。",
        alt: "Excalidraw で写真アップロードの図が順を追って再生されます。矢印の先を Gallery から Review へドラッグすると、図が新しい経路でもう一度再生されます。",
      },
      "excalidraw-paste-table": {
        task: "スプレッドシートのセルを表として貼り付ける",
        workflow:
          "見出し行を含めてスプレッドシートの範囲をコピーします。Excalidraw のキャンバスに貼り付け、貼り付けダイアログで Table を選びます。ここでは API Release Readiness の下に、各サービスの担当者、レイテンシ、リリース状況が表として貼り付けられます。値を変えるには、セルをダブルクリックして Enter を押し、テキストを編集します。",
        detailAlt:
          "Excalidraw のキャンバスに貼り付けた API Release Readiness 表のクローズアップで、Auth API、Billing Worker、Search Index、Webhook Queue の Service、Owner、Latency、Status が並んでいます。",
        alt: "Excalidraw の API Release Readiness ボードに、Auth API、Billing Worker、Search Index、Webhook Queue の Service、Owner、Latency、Status をまとめた表が貼り付けられています。",
        link: "編集できる表を求めた Excalidraw コミュニティのリクエスト",
      },
      "figcraft-compare-gaps": {
        task: "カード間の間隔を測る",
        workflow:
          "兄弟レイヤーの行か、その周りのフレームを選んで View → Compare gaps を選びます。隣り合うカード間の距離を読みます。最後の間隔は 36 ピクセルで他は 24 ピクセルなので、この行のリズムが崩れる場所がはっきり分かります。",
        alt: "24、24、36 ピクセルの間隔で並ぶ商品カード4枚と、赤で示された最後の距離。",
      },
      "figcraft-merge-shades": {
        task: "ほぼ同じ色をまとめる",
        workflow:
          "整理したいフレームを選んで Edit → Merge shades を選びます。FigCraft が似た色をまとめ、各グループで一番多い色を提案します。デザインシステムで決まった色があれば別のスウォッチを選んで、まとめる前にグループを確認します。",
        alt: "Merge shades パネルに灰色と紫と緑の似たスウォッチのグループが見える金融ダッシュボード。",
        link: "ほぼ同じ色の扱いを語る Figma デザイナー",
      },
      "figcraft-explode-layers": {
        task: "奥に隠れたレイヤーを選択する",
        workflow:
          "現在のフレームを傾けてレイヤーの間隔を広げます。隙間から見えたレイヤーを選びます。ドキュメントの内容は変わりません。",
        beforeAlt: "平面表示でフレーム内のレイヤーが重なっています。",
        alt: "同じフレームが 3D で傾き、レイヤーの間に隙間ができています。",
      },
      "figcraft-simulate-colorblindness": {
        task: "見分けにくい色がないかページを確認する",
        workflow:
          "View → Color vision を開いて Deuteranopia を選びます。ボタンと写真を元の表示と比べます。色だけで目立たせている部分があれば、ラベルかアイコンを加えます。元の配色を確認するには Normal に戻します。",
        alt: "Deuteranopia プレビューの旅行ページ。赤いボタンと赤い花がオリーブ色に見えます。",
        beforeAlt:
          "Normal モードの同じ旅行ページ。赤いボタン、ピンク色の砂漠の空、赤と黄色の花が見えます。",
        link: "Figma デザイナーが使う色覚ツール",
      },
      "figcraft-stress-test-text": {
        task: "翻訳前にボタンのラベルをテストする",
        workflow:
          "フレームを選んで Text → Stress test text を選びます。元のラベルの約 35% 長い一時コピーが横に現れます。2つの注文ボタンを比べて、切り取られた文字や2行目がないか確認して、余白を決めます。",
        alt: "コーヒーの注文画面と、タイトルとボタンの文字が収まらなくなった長いアクセント付きバージョン。",
        link: "言語ごとにレイアウトを確認する方法を語るデザインチーム",
      },
      "zed-test-screenshot": {
        requires:
          "Appleシリコン搭載Mac専用です。AppleのCommand Line Tools、Rust、CMake、Node.js 22.18以降と、16 GBの空き容量が必要です。初回のインストールには20分ほどかかることがあります。サインイン情報とAIキーは暗号化されずに保存されます。Zedのソースコードからビルドしたもので、Zedとは提携していません。",
        task: "スクリーンショットテストが見つけた変化を見る",
        workflow:
          "Playwright と保存済みの基準スクリーンショットがあるプロジェクトで、テストの横の三角をクリックします。ページが変わっていると、失敗した行の下に画像が表示されます。ドラッグして比較するか、変わったピクセルだけを表示します。ページを直してテストをもう一度実行すると、画像は消えます。",
        beforeAlt:
          "Zed のテストファイルで、失敗した行の下に照明ショップの画像が表示されています。期待される側には Buy now ボタンがあり、実際の側にはありません。",
        alt: "同じテストで、変わったピクセルだけを表示しています。消えた Buy now ボタンの形が赤く目立ちます。",
        clipNote: "動画は早送りしています。",
      },
      "ghostty-tag-agent": {
        requires:
          "Appleシリコン搭載Mac専用です。Xcode 26（Metalツールチェーンを含む）、Zig 0.17.0、gettext、Node.js 22.18以降、3 GBの空き容量と、サインイン済みのClaude CodeまたはCodexが必要です。",
        task: "提案されたコマンドを変更する",
        workflow:
          "空のプロンプトに @claude または @codex と入力して、エラーについて質問します。エージェントが説明し、プロンプトにコマンドを 1 つ入力します。変更を頼むには Command＋R を押します。Return キーを押すまで何も実行されません。",
        alt: "ターミナルに、ポート 3000 が予約済みだと表示されています。Claude がプロンプトに PORT=3001 npm run dev を入力し、その下に短い説明があります。",
      },
      "ghostty-toggle-tabs": {
        task: "最後に使ったターミナルタブに戻る",
        workflow:
          "Agent-Native を開いて macOS のアクセシビリティ許可を有効にし、1つの Ghostty ウィンドウで2つのタブを訪れます。⌘B を押すとログが流れていても前のタブに戻ります。もう一度押すとシェルに戻ります。⌘9 は一番右のタブを選びます。",
        alt: "タブ 2 のログを開いたまま、タブ 9 のシェルに戻った状態。",
        beforeAlt:
          "同じ Ghostty ウィンドウのタブ 2 にリアルタイムのログ、タブ 9 にシェルが開いている。",
        link: "最後に使ったタブへのショートカットを求める Ghostty リクエスト",
      },
      "opendaw-strip-silence": {
        task: "ボーカルフレーズ間の無音を除く",
        workflow:
          "オーディオ領域を右クリックして Strip silence を選びます。編集を適用する前に陰影の間隔を確認します。Threshold を下げれば小さな発音を残せて、Min gap を上げれば短い息を残せて、Fade を調整すれば切り口を柔らかくできます。残ったフレーズは他のトラックとタイミングが合います。",
        detailAlt:
          "Threshold と gap と fade のコントロールと並んで6つのフレーズに分かれたボーカル波形。",
        alt: "openDAW で、ハーモニー、エレクトリックピアノ、ベース、ドラムの連続したトラックの上に、リードボーカルのクリップが 6 つに分かれて並んでいます。",
        link: "録音クリップから休止を切り取る方法を語る Ableton ユーザー",
      },
      "openpencil-merge-shades": {
        task: "選択した図形のほぼ同じ色をそろえる",
        workflow:
          "図形を選んで Edit → Merge shades を選びます。OpenPencil が表示される単色の塗りと輪郭を比べて、各グループで一番多い色を使います。わずかな違いが意図的なものなら1手順で統合を取り消せます。",
        detailAlt:
          "OpenPencil で選択した 3 つの Harbor blue の色見本が、同じ塗り 2563EB に統一されています。",
        alt: "OpenPencil で選択した 6 つのアイコンの背景が、同じグレー（#404040）に統一されています。",
        link: "似た色を整理することについての Figma の議論",
      },
      "openpencil-remap-fonts": {
        task: "フォントを置き換え、ないウェイトを割り当てる",
        workflow:
          "Text → Remap fonts を選んで、対象を選択範囲かページ全体に設定します。新しい書体を選んでウェイトの対応を確認します。Semibold がなければその行に Medium を試して、見出しには Bold を残します。適用前に影響するレイヤー数を確認します。",
        alt: "12レイヤーにわたって Semibold が Medium に対応した Inter から IBM Plex Sans へのフォント対応。",
        link: "デザイン全体でフォントを置き換える方法を語る Figma ユーザー",
      },
      "openpencil-simulate-colorblindness": {
        task: "色覚の違いでデザインをプレビューする",
        workflow:
          "View → Color vision → Deuteranopia を選んで、デザインのうち色だけで区別している部分を確認します。赤と緑は、よく似たオリーブ色や茶色になることがあります。Protanopia と Tritanopia も試してから、Normal を選んで元の色に戻します。プレビューはドキュメントの塗りと輪郭を変えません。",
        alt: "2 型色覚のシミュレーションでは月別注文数を示す 2 本の線がほぼ同じ色に見えます。",
        beforeAlt:
          "月次注文グラフの横にある Color vision メニューと、赤と緑の系列。",
        link: "デザイン作業での色覚プレビューについての議論",
      },
      "vscode-agent-workbench": {
        intro:
          "コードの横でチャットし、エージェントのセッションは専用のウィンドウで確認できます。この表示はダークテーマ向けです。ライトテーマとハイコントラストテーマでは、VS Codeの標準の表示になります。",
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Git、12 GBの空き容量が必要です。チャットにはご自分のエージェントが必要です。ほとんどのエージェントではサインインが必要です。Start Overを使う前や以前のメッセージを編集する前に、作業内容をコミットしてください。VS Codeがエージェントによるファイルの変更を取り消し、その後にご自分で同じファイルに加えた変更も失われることがあります。更新するには、My Codeを終了して npx an-mod@latest remove vscode-agent-workbench --repo vscode を実行し、その後もう一度インストールコマンドを実行してください。",
        task: "読んでいるコードについて質問する",
        workflow:
          "Command＋I を押してチャットを開きます。コードを選択して Command＋L を押すと、チャットに添付できます。Command＋E でエディターとAgentsウィンドウを切り替えます。表示されているのは架空のプロジェクトです。",
        alt: "コンパクトなダーク表示のエディターで、tide-clockという架空のプロジェクトを開いています。左にファイル一覧、中央にtide.ts、右に空のチャットがあります。",
      },
      "vscode-code-move": {
        intro:
          "別のファイルに移したコードは、大きな削除と大きな追加に見えます。新しい場所へ滑るように動く様子を見てから、残った部分を読めます。",
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Git、12 GBの空き容量が必要です。初回のインストールには約5分かかります。",
        task: "別のファイルに移動したコードをレビューする",
        workflow:
          "複数のファイルを含む差分を開き、Option＋F7 を押します。移動した行は、両方のファイルで1行に折りたたまれます。ファイル名をクリックすると、もう一方の場所へ移動します。編集も加えられた行は表示されたままです。",
        alt: "クラスが専用のファイルに移されたVS Codeの比較画面です。コードのまとまりが元のファイルから新しいファイルへ滑り、移動元を示す1行に折りたたまれます。その後、行が元に戻ります。",
      },
      "vscode-pr-map": {
        intro:
          "プルリクエストを開くと、変更されたファイルがフォルダーごとのタイルで並びます。変更が大きいほど、タイルも大きくなります。",
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Gitが必要です。非公開のプルリクエストは、アドレスからは開けません。その場合は、Mac上でブランチを比較してください。",
        task: "大きなプルリクエストの全体をつかむ",
        workflow:
          "コマンドパレットで Pull Request Map: Open Comparison を選び、公開プルリクエストのアドレスを貼り付けます。比較を開いた状態で Canvas をオフにし、パレットから Pull Request Map: Toggle Map を選びます。タイルをクリックすると差分が開きます。Option＋Command＋R を押すと、そのファイルを確認済みにできます。",
        alt: "VS Codeのプルリクエストで変更された192個のファイルが、フォルダーごとにマップに並んでいます。throwIfCanceledという名前が選ばれ、それを使うファイルだけが明るいままです。そのうちの1つが差分として開き、その後マップに戻ります。",
      },
      "vscode-peel-stack": {
        intro:
          "積み重なったプルリクエストを1つの差分として表示し、それぞれが何を変えたかも個別に確認できます。",
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Gitが必要です。非公開のプルリクエストは、アドレスからは開けません。その場合は、Mac上でブランチを比較してください。",
        task: "積み重なったプルリクエストをレビューする",
        workflow:
          "コマンドパレットで Git: Peel the Stack を選び、スタックに含まれる公開プルリクエストのアドレスを貼り付けます。Enter を押すと、まとめた差分が表示されます。番号を右に引き出して下へドラッグすると、プルリクエストを1つずつ確認できます。",
        alt: "PyTorchの21個のプルリクエストの一覧が、1つの差分にまとまります。ポインターが最初の番号を引き出して下へ動くと、差分にプルリクエストが1つずつ表示されます。その後、一覧が再び開きます。",
      },
      "vscode-canvas": {
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Git、12 GBの空き容量が必要です。初回のインストールには約5分かかります。",
        task: "インポート先のファイルをたどる",
        workflow:
          "View → Appearance → Toggle Canvas を選びます。線をたどってインポート先のカードでファイルを編集します。もう一度 Toggle Canvas を選ぶとタブ表示に戻ります。",
        alt: "VS Codeで、灯台のポスター3枚とコードファイル3つが1つのキャンバスに並んでいます。index.htmlと、そこから読み込まれる2つのファイルが線で結ばれています。Heceta Headのポスターにズームインし、また元の表示に戻ります。",
      },
      "openpencil-spacing-guides": {
        task: "一列に並んだ図形の間隔を測る",
        workflow:
          "図形を一緒に選んで View → Compare gaps を選ぶか、Alt+Shift+R を押します。隣り合う図形間のピクセル距離を読みます。そろった間隔のラベルは灰色、違う間隔のラベルは赤です。どの図形がずれているかを確かめてから動かします。",
        alt: "一列に並んで選択された 4 つの色付きの正方形。24 ピクセルの 2 つの間隔には灰色、40 ピクセルの間隔には赤のラベルが付いています。",
      },
      "openpencil-stress-test-text": {
        task: "翻訳レイアウトからあふれるテキストを見つける",
        workflow:
          "フレームを1つ選んで Alt+Shift+T を押します。OpenPencil が右にアクセント付きで長い一時コピーを置きます。トライアルボタンを確認し、機能リストに余分な行がないか見ます。長いラベルが膨張を再現するので、翻訳が来る前にレイアウトを確認できます。",
        alt: "右端で切り取られた長いトライアルラベルを示すサブスクリプションカードの2バージョン。",
        link: "より長い翻訳をデザインでテストする方法を語るチーム",
      },
      "openslide-print-handouts": {
        task: "メモ付きでページあたり3枚のスライドを印刷する",
        workflow:
          "Download を開いて Print handouts を選びます。各 A4 ページにスライドのサムネール3枚と各スライドに罫線8行が組み合わされます。まず PDF で保存して小さなグラフのラベルを確認し、部屋用のコピーを印刷します。短い最終ページにも書く余白が同じようにあります。",
        detailAlt:
          "Open Slide のスライド「Papercut Zine Fest 2027」の上に書き出しメニューが開き、Print handouts が強調表示されています。",
        alt: "各スライドの下に8行の罫線があり、左にスライドサムネールと右にメモの余白がある配布資料ページ2枚。",
        link: "手書きメモの余白を残す方法について語る PowerPoint ユーザー",
      },
      "pdfcraft-find-duplicates": {
        task: "重複ページを確認する",
        workflow:
          "Edit → Pages → Find duplicate pages を選びます。削除前に確認し、残すページの選択を解除してください。",
        alt: "岩の海岸の写真を載せた旅行ガイド。",
      },
      "photocraft-layer-names": {
        task: "レイヤー名をまとめて変更する",
        workflow:
          "レイヤーを選び、Layer → Find and Replace Layer Names を開きます。置換欄を空にすると検索語が消えます。",
        alt: "Springで始まる5つのレイヤー名と海岸のポスター。",
      },
      "openpencil-copy-all-text": {
        task: "デザインの文章を校正する",
        workflow:
          "選択範囲を右クリックし、Copy/Paste as → Copy all text を選びます。",
        alt: "出発時刻と予約ボタンのあるフェリーのカード。",
      },
      "pdfcraft-find-blanks": {
        task: "両面 PDF スキャンで白紙の裏面を見つける",
        workflow:
          "Edit → Pages → Find blank pages を選びます。PDFCraft がスキャンをローカルで確認し、白紙らしきものを選びます。選ばれたサムネールに薄い署名や鉛筆の跡や短い最終段落がないか見ます。残したいページの選択を外してから残りをまとめて削除します。",
        detailAlt:
          "PDF ページのサムネールメニューにある Find blank pages コマンド。",
        alt: "PDFCraft で注文書のサンプルと白紙のスキャン画像が並び、サムネイルパネルでは 2、4、6 ページが選択されています。",
        link: "スキャンでの白紙ページの扱いを語る Acrobat ユーザー",
      },
      "photocraft-separate-texture": {
        task: "周波数分離で質感とトーンを分ける",
        workflow:
          "8-bit RGB 写真で表示中のピクセルレイヤーを選んで Image → Separate texture を選びます。Tone プレビューで細部が消えて大きな輪郭に鋭さが残るまで Radius を上げます。Texture に切り替えて細部を確認し、適用後に2レイヤーを別々にレタッチします。",
        detailAlt:
          "PhotoCraft に柑橘類の写真が表示され、元の背景の上にある Frequency Separation グループに Texture と Tone のレイヤーが並んでいます。",
        alt: "オレンジの皮の拡大と Tone プレビューと3ピクセルの分離半径。",
        link: "Photoshop での周波数分離を語るレタッチャー",
      },
      "excalidraw-tidy-diagram": {
        task: "入り組んだフローチャートを整える",
        workflow:
          "図形と矢印を選択し、図形を右クリックして「Tidy diagram」を選びます。矢印の接続を保ったまま分岐先が横に並びます。ロックした図形は移動しません。「元に戻す」で元の配置に戻せます。",
        beforeAlt:
          "写真アップロードの図で、箱をつなぐ矢印が交差し、一部は別の箱の後ろを通っています。",
        alt: "同じ図が4段に並び、矢印は交差せずに上から下へ伸びています。",
      },
      "svgedit-merge-shades": {
        task: "SVG のよく似た塗りの色をまとめる",
        workflow:
          "SVG-Edit のメニューから「Merge shades」を選びます。プレビューを確認し、区別しておきたい単色の塗りはチェックを外します。Merge で選んだグループを適用し、Esc でキャンセルします。元に戻す操作 1 回ですべての色が戻ります。",
        alt: "SVG-Edit の Merge shades ダイアログで、よく似た 3 種類の青の図形 5 つがグループ化されています。",
      },
      "squoosh-limit-size": {
        task: "JPEG をファイルサイズの上限に収まるよう圧縮する",
        workflow:
          "MozJPEG を選び、Limit size に 50 KB と入力して Fit をクリックします。境界線を花びらの上で動かして細部を確認します。最低画質でも上限を超える場合は、画像の縦横のサイズを小さくして再試行してください。",
        alt: "Squoosh のレッサーパンダの写真に重なる境界線と Limit size の入力欄。",
      },
      "univer-compare-sheets": {
        task: "スプレッドシートの2バージョンを比べる",
        workflow:
          "元のシートタブを右クリックして Compare sheets を選び、改訂版シートを選びます。製品コードのような安定した識別子で行を対応付けます。比較シートで価格の変更と追加や削除された項目を別々に確認すると、並べ直された見積もりも見直しやすくなります。",
        alt: "旧価格と新価格と差分と、色分けされた追加行と削除行を示す比較シート。",
        link: "改訂見積もりを比べる Excel ユーザー",
      },
      "univer-formula-auditor": {
        task: "数式を入力元までさかのぼる",
        workflow:
          "合計を選んで Formulas → Audit formulas を選びます。サイドバーで中間値を見て、最初におかしい結果を探します。Precedents をたどって数式に効くセルを見て、Dependents で修正が効く他の合計も確認します。",
        detailAlt:
          "Univer で F9 の予備費の数式をたどると、各プロジェクトの小計と 7.5% の料率が参照元として表示され、F9 を参照する予算総額が強調表示されています。",
        alt: "数式と結果の横で計算に使うセルがハイライトされた売上予測。",
      },
      "univer-match-names": {
        task: "2つのリストで会社名をそろえる",
        workflow:
          "最初のリストを選んで右クリックし、Match names を選びます。2番目の範囲を選んで、1行目に見出しがあるか確認します。結果に頼る前に不確かなペアを見直します。綴りの違いが同じ会社を指すこともあれば、似た名前が別の口座であることもあります。",
        alt: "新しいシートで一致した名前、要確認の候補、一致しなかった名前を区別できます。",
        beforeAlt:
          "請求と CRM の口座が一致スコアとレビューが必要なペア数の横にある画面。",
        link: "名前の表記ゆれをそろえることについての Excel の議論",
      },
      "univer-split-rows": {
        task: "セル内のリストを別行に分ける",
        workflow:
          "ゲストリストの列を選んで右クリックし、Split rows を選びます。カンマとセミコロンと改行で名前が分かれます。名前を二重引用符で囲むと Lee, Kim のようにまとまります。新しいシートではゲストごとにイベントと時刻と部屋が繰り返されます。",
        alt: "名前の横にイベント日と時刻と部屋が繰り返されたゲスト1人1行の表。",
        link: "出席者リストを行に変える Excel ユーザー",
      },
      "univer-unpivot-columns": {
        task: "月次列をUnpivotして行にする",
        workflow:
          "表を選んでコンテキストメニューから Unpivot columns を選びます。Item を識別子として残し、ライブプレビューを確認して Create sheet をクリックします。新しいシートでは各月が Item、Date、Value を持つ1行になり、元の表は変わりません。",
        alt: "新しいシートでは、品目ごとに各月が 1 行ずつ、Item、Date、Value の列で表示されます。",
        beforeAlt: "プレビュー付きの Unpivot columns パネルの横にある月次列。",
        link: "月次レポートを行に変えることについての Excel の議論",
      },
      "zed-compare-syntax": {
        task: "書式ノイズなしでコード差分を読む",
        workflow:
          "ローカル編集のあるファイルを開き、Zed のタスクランナーから Compare syntax を実行するか ⌥⇧⌘D を押します。Git HEAD と比べて変更を確認します。フォーマッターがファイル全体を折り返しても変更された計算が目立ちます。このタスクはインストールされれば Difftastic を使います。",
        detailAlt:
          "Zed で 57 行の書式変更を除外すると、pricing.ts の構文に変更はないと表示されます。",
        alt: "Zed が ferry-a.ts で North から South に変わった箇所を強調表示しています。出発時刻は同じです。",
        link: "Difftastic サポートを求める Zed ユーザー",
      },
      "zed-open-workspace": {
        task: "VS Code ワークスペースを Zed で開く",
        workflow:
          "Zed のタスクランナーから Open workspace を実行するか ⌥⇧⌘O を押します。.code-workspace ファイルを選ぶとローカルフォルダーが1ウィンドウで開きます。サイドバーで各プロジェクトルートを展開し、API と共有ライブラリとウェブクライアントが揃っているか確認します。",
        alt: "TypeScript エディターの横で複数のローカルフォルダーが開いた Zed プロジェクトツリー。",
        link: ".code-workspace サポートを求める Zed リクエスト",
      },
      "rscode-pr-map": {
        task: "プルリクエストやブランチをマップで俯瞰レビューする",
        workflow:
          "RSCode で信頼できるプロジェクトを開きます。⌃⌘M（または Pull Request Map: Open Comparison）を実行し、ローカルGit範囲、作業ツリーの変更、または公開GitHub PRのURLを選びます。変更量に応じたタイルをクリックするとRSCodeのネイティブ差分が開き、⌥⌘Rでレビュー済みにできます。",
        alt: "RSCodeのプルリクエストマップ。変更されたTypeScriptファイルがフォルダ別タイルで並び、行数とローカルメモが表示されている。",
        detailAlt:
          "RSCodeのライトテーマで表示したプルリクエストマップ。フォルダタイルと右側のファイルインスペクターが見える。",
      },
      "rscode-peel-stack": {
        task: "コミットやブランチのスタックを1レイヤーずつ確認する",
        workflow:
          "RSCode で信頼できるプロジェクトを開きます。⌃⌘K（または Peel the Stack: Open Stack）を実行し、コミット範囲またはブランチ列を選びます。Allで統合差分を見た後、番号付きストリップや上下キーで各レイヤーを個別に確認できます。",
        alt: "RSCodeのスタック表示。左の番号ストリップでレイヤー2が選択され、invoice.tsにレイヤー3での再編集バッジが付いている。",
        detailAlt:
          "RSCodeのライトテーマで表示したスタック表示。左に番号付きレイヤー、右に差分プレビューが並んでいる。",
      },
      "zen-snooze-tabs": {
        task: "ブラウザタブを明日に戻す",
        workflow:
          "再訪したいページで Snooze tabs を開きます。Tomorrow 9 AM を選ぶかカスタム時刻を設定します。タブは期限までワークスペースから離れます。早めに必要ならスヌーズ一覧でそのページを見つけて Wake now を選びます。",
        alt: "明日と来週とカスタム時刻の選択肢と Wake now アクションがある旅行記事。",
        link: "タブのスヌーズへの Zen ユーザーのアプローチ",
      },
      "vscode-live-component": {
        intro:
          "Reactコンポーネントをコード行のすぐ下に表示します。数値をドラッグすると、その場で変化します。",
        requires:
          "Mac専用です。Xcode Command Line Tools、Node.js 22.18以降、Git、12 GBの空き容量が必要です。初回のインストールには約5分かかります。Viteを使うReactプロジェクトに対応しています。",
        task: "JSX タグ内の値を調整する",
        workflow:
          "信頼できる Vite プロジェクトでコンポーネントサーバーを起動します。JSX タグにカーソルを置き、「Toggle Live Component」を選びます。Command キーを押しながら数値を左右にドラッグします。「元に戻す」1 回でドラッグ前の値に戻ります。",
        beforeAlt: "エディター内の数値を含む JSX タグ。",
        alt: "タグのすぐ下に描画された React コンポーネント。",
      },
      "code-server-vertical-tabs": {
        task: "縦タブ一覧で開いているエディターを見つける",
        workflow:
          "サイドバーの Tabs ビューを開き、Filter open tabs に .test などファイル名の一部を入力します。一覧には cart.test.ts や tax.test.ts など、一致するファイルだけが残ります。項目を選ぶとそのファイルに切り替わります。",
        detailAlt:
          "縦型の Tabs サイドバーでは 6 ファイルがエディターのペイン別に整理され、orbit.ts と planets.ts が左右に並んで開いています。",
        alt: "アクティブファイルの横にある、開いている TypeScript ファイルの縦一覧。cart.test.ts と tax.test.ts に絞り込まれています。",
      },
      "excalidraw-export-grid": {
        task: "グリッドを残して図を書き出す",
        workflow:
          "Export image で Include grid をオンにします。プレビューのグリッド線に合わせて図形を確認し、PNG または SVG 形式で保存します。PNG を文書に直接コピーすることもできます。背景とダークモードはグリッドとは別に設定できます。",
        alt: "グリッドを有効にした Excalidraw の書き出しプレビューに表示された角丸の長方形と楕円。",
        link: "Excalidraw でグリッド付きの書き出しが求められる理由",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "フローチャートやネットワーク図の図形ライブラリ",
          "1": "図形を動かすと追従するコネクタ",
          "2": "1つの図に複数のページ",
          "3": "Visio（.vsdx）の読み込み",
          "4": "PNG、SVG、PDFへの書き出し",
        },
      },
      handy: {
        overview:
          "ショートカットを押して話すと、Handy が入力中の場所に言葉を貼り付けます。音声認識モデルはお使いのパソコン上で動きます。\n\n「Get」で Apple シリコン搭載の Mac に Handy をインストールできます。Handy はマイクとアクセシビリティの許可を求め、最初の音声入力の前に選んだモデルをダウンロードします。\n\n音声スニペットと音声書式は、Handy の履歴から貼り付けたテキストのコピーに対して働きます。スニペットは保存した語句を展開します。書式は「new line」と「new paragraph」を改行にします。どちらも、音声入力中に Handy が打ち込む内容は変えません。",
        features: {
          "0": "入力中のアプリに音声で入力",
          "1": "ローカルの音声認識モデルを選ぶ",
          "2": "履歴から最近の文字起こしをコピー",
        },
      },
      openwhispr: {
        overview:
          "作業中のアプリに直接音声で入力したり、録音をテキストに変換したりできます。音声をパソコンの外に送らずに処理するには、ローカルの音声認識モデルを選びます。クラウドサービスに接続することもできます。\n\n「Get」で Apple シリコン搭載の Mac に OpenWhispr をインストールできます。動画は Linux 版の画面です。\n\n10.7 秒の録音を Ribbon で文字起こししたところ、書き出した SRT 字幕は冒頭の 3 秒間しか表示されませんでした。",
        features: {
          "0": "メモに音声で入力",
          "1": "音声ファイルの読み込み",
          "2": "テキストと SRT 字幕の書き出し",
        },
      },
      yogurt: {
        overview:
          "Yogurt は会議にボットを参加させずに通話を書き起こし、要約の下書きを作ります。共有する前に、名前と期限を書き起こしと照らし合わせてください。\n\nApple シリコン搭載の Mac で macOS 14.4 以降を使用している場合にインストールできます。初回起動時に数 GB のモデルをダウンロードします。画面は Linux 版です。",
        features: {
          "0": "Granola のメモを取り込む",
          "1": "会議の書き起こしを検索する",
          "2": "次の作業を確認する",
        },
      },
      meetily: {
        overview:
          "Meetily Community には Apple silicon Mac が必要です。Get をクリックすると、Desktop は Zackriya Solutions からアプリ (48.1 MB) と Hugging Face から5つのモデルファイル (合計 3.41 GB) をダウンロードする前に確認します。Parakeet が録音を文字起こしし、Qwen が Mac 上で要約を作成します。\n\nDownloads または Desktop にある録音の場合は、まず Meetily を開いてください。Agent-Native で「Copy recording to Meetily」を選択し、次にそのコピーを Meetily にインポートしてください。\n\nメモを共有する前に、文字起こしと照らし合わせて名前や期限を確認してください。写真は Linux 版を示しています。",
        features: {
          "0": "録音した会議を文字起こしする",
          "1": "文字起こしを検索する",
          "2": "通話をローカルで要約する",
        },
      },
      hex: {
        overview:
          "macOS 15 以降を実行する Apple silicon Mac で、メッセージや下書きを音声入力できます。\n\n私たちの Mac では、初めて開いたときに Hex が音声モデルファイル約 733 MB を自動的にダウンロードしました。49.8 MB のアプリ本体は別です。モデルの準備ができれば、オフラインで音声入力できます。",
        features: {
          "0": "音声入力したテキストをカーソル位置に貼り付け",
          "1": "フィラー ワードを削除",
          "2": "名前を語彙に追加",
        },
      },
      opendesign: {
        overview:
          "ローカル版の OpenDesign でプロトタイプを確認し、個々の要素に質問を残せます。",
        features: {
          "0": "コードを調べる",
          "1": "要素にコメントを固定する",
          "2": "デザインテンプレートを探す",
        },
      },
      pireel: {
        overview:
          "タイムラインでクリップを切り揃えて並べ、最初の動画クリップに手動で字幕を付け、MP4 に書き出せます。このバージョンにはクラウド AI と自動文字起こしはありません。",
        features: {
          "0": "動画クリップを読み込む",
          "1": "字幕のテキストを編集する",
          "2": "MP4 に書き出す",
        },
      },
      presenton: {
        overview:
          "ローカル版の Presenton でスライドを手動で作成するか、自分で設定したモデルを使って生成できます。",
        features: {
          "0": "スライドの文字を編集する",
          "1": "レイアウトを変更する",
          "2": "アウトラインを確認する",
        },
      },
      lightcraft: {
        overview:
          "LightCraft は、元の写真を変更せずに撮影分の整理と編集ができる、Lightroom に代わる無料のオープンソースアプリです。2枚を同時に拡大するか、オプションの Mod「ブリンク比較」で切り替えて、どちらがよりシャープか確かめられます。選んだ写真は、ファイル名付きの PDF コンタクトシートとして保存でき、そのまま印刷に使えます。\n\nLightroom Classicのカタログを読み込むにはMac版を使ってください。スマートコレクションは通常のアルバムになります。",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "被写体の切り抜き",
      "lightcraft-darkroom": "Darkroom テーマ",
      "figcraft-pdf-page-order": "PDF のページ順",
      "thread-notifications": "スレッドごとの通知",
      "thread-compaction": "スレッドの圧縮モード",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "ライブアクティビティ",
      "j3-code": "J3 Code",
      "workspace-panel": "ワークスペースパネル",
      "image-switcher": "画像スイッチャー",
      "excalidraw-run-diagram": "図を再生",
      "drawdb-copy-join": "JOIN をコピー",
      "drawdb-find-unindexed-keys": "インデックスのないキーを検索",
      "actual-budget-check-balances": "残高を確認",
      "actual-budget-find-repeats": "重複の候補を検索",
      "stackedit-paste-table": "表を貼り付け",
      "stackedit-check-anchors": "アンカーを確認",
      "mermaid-rename-node": "名前の変更をプレビュー",
      "mermaid-number-edges": "エッジに番号を付ける",
      "plannotator-check-overlaps": "重なりを確認",
      "plannotator-check-anchors": "アンカーを確認",
      "open-webui-compare-answers": "回答を比較",
      "open-webui-collect-code": "コードをまとめる",
      "svgedit-select-matching-paint": "一致する塗りを選択",
      "svgedit-merge-shades": "近い色を統合",
      "graphviz-trace-branch": "分岐を追跡",
      "graphviz-shortest-route": "最短ルート",
      "jsoncrack-create-patch": "パッチを作成",
      "jsoncrack-find-outliers": "外れ値を検索",
      "dbeaver-compare-results": "結果を比較",
      "figcraft-check-tap-zones": "タップ領域を確認",
      "openpencil-preview-breakpoints": "ブレークポイントのプレビュー",
      "openslide-speaker-teleprompter": "発表者用プロンプター",
      "hyperframes-zoom-clicks": "クリックを拡大",
      "pdfcraft-interleave-scans": "スキャンを交互に結合",
      "pdfcraft-split-spreads": "見開きを分割",
      "jspaint-mirror-brush": "ミラーブラシ",
      "jspaint-tile-preview": "タイルプレビュー",
      "deckcraft-estimate-pacing": "発表時間を見積もる",
      "vscode-code-move": "コードの移動を見る",
      "vscode-canvas": "キャンバス",
      "deckcraft-flag-overflow": "はみ出しを検出",
      "wordcraft-find-repeats": "重複を検索",
      "wordcraft-check-acronyms": "略語を確認",
      "vscode-live-component": "ライブコンポーネント",
      "vscode-agent-workbench": "エージェント用ワークスペース",
      "vscode-pr-map": "プルリクエストマップ",
      "vscode-peel-stack": "スタックをめくる",
      "designcraft-size-cover": "表紙サイズを計算",
      "designcraft-weigh-copies": "用紙の重さを計算",
      "cadcraft-total-paths": "パスの長さを集計",
      "cadcraft-group-circles": "円をグループ化",
      "filmcraft-copy-chapters": "チャプターをコピー",
      "filmcraft-zoom-clicks": "クリックを拡大",
      "zed-test-screenshot": "テストの下にスクリーンショット",
      "ghostty-tag-agent": "エージェントを呼び出す",
      "soundcraft-select-alternates": "1つおきに選択",
      "soundcraft-strum-chords": "コードをストラム",
      "materialcraft-find-dead-ends": "行き止まりを検索",
      "materialcraft-trace-impact": "影響を追跡",
      "effectcraft-find-gaps": "空白を検索",
      "effectcraft-find-busy-frames": "重なりを検索",
      "notecraft-show-backlinks": "バックリンクを表示",
      "notecraft-find-broken-links": "リンク切れを探す",
      "mailcraft-split-inbox": "受信トレイを分ける",
      "mailcraft-check-audience": "宛先を確認",
      "figcraft-explode-layers": "レイヤーの分解表示",
      "vectorcraft-compare-gaps": "間隔を比較",
      "vectorcraft-flag-fractional-edges": "端数のあるエッジを検出",
      "lightcraft-focus-peaking": "ピーキング表示",
      "lightcraft-blink-compare": "ブリンク比較",
      "solidcraft-check-bed-fit": "ベッド収まり確認",
      "solidcraft-compare-blanks": "素材ブランク比較",
      "texturecraft-check-seams": "シーム確認",
      "texturecraft-budget-maps": "マップメモリ見積り",
      "photocraft-keep-the-warp": "ゆがみを保持",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "フリンジを確認",
      "photocraft-smooth-brush": "スムーズブラシ",
      "posthog-rotate-dashboards": "ダッシュボードを自動切り替え",
      "opendesign-comments": "デザインフィードバック",
      "opendesign-check-tap-targets": "タップ領域を確認",
      "presenton-comments": "デッキフィードバック",
      "presenton-flag-overflow": "はみ出しを検出",
      "pireel-import-captions": "字幕を読み込む",
      "pireel-correct-all": "検索と置換",
      "musescore-find-parallels": "並達・連続5度/8度を検索",
      "musescore-check-page-turns": "譜めくりをチェック",
      "kdenlive-cut-pauses": "無音部分をカット",
      "kdenlive-vertical-copy": "縦長コピーを作成",
      "audacity-detect-plosives": "破裂音を検出",
      "audacity-tame-sibilance": "歯擦音を抑える",
      "figcraft-classic-tools": "クラシックUI",
      "figcraft-original-tabs": "オリジナルタブ",
      "figcraft-agent-mentions": "エージェントメンション",
      "figcraft-compare-gaps": "余白の比較",
      "figcraft-export-presets": "エクスポートセット",
      "figcraft-merge-shades": "類似色の統合",
      "figcraft-simulate-colorblindness": "色覚シミュレーション",
      "figcraft-stress-test-text": "テキストのストレステスト",
      "figcraft-swatch-pinning": "スウォッチの固定",
      "openpencil-simulate-colorblindness": "色覚シミュレーション",
      "openpencil-agent-mentions": "エージェントメンション",
      "openpencil-merge-shades": "類似色の統合",
      "openpencil-remap-fonts": "フォントのリマップ",
      "openpencil-spacing-guides": "余白の比較",
      "openpencil-stress-test-text": "テキストのストレステスト",
      "openpencil-copy-all-text": "全テキストをコピー",
      "openpencil-export-sets": "エクスポートセット",
      "design-check-tap-zones": "タップ領域の確認",
      "design-stress-text": "テキストのストレステスト",
      "photocraft-history-wipe": "スライダーで編集前後を比較",
      "photocraft-darkroom": "ダークルームレイアウト",
      "photocraft-agent-mentions": "エージェントメンション",
      "photocraft-layer-names": "レイヤー名の検索・置換",
      "photocraft-separate-texture": "テクスチャの分離",
      "compositor-compare-edits": "編集前後の比較",
      "immich-library-shortcuts": "ライブラリショートカット",
      "immich-selection-focus": "選択アイテムにフォーカス",
      "immich-thumbnail-privacy": "サムネイルをぼかす",
      "immich-compare-details": "詳細の比較",
      "immich-rank-sharpness": "鮮明度のランク付け",
      "excalidraw-tidy-diagram": "図の整理",
      "excalidraw-code-window": "コードウィンドウ",
      "excalidraw-slides": "フレームのプレゼン",
      "excalidraw-agent-mentions": "エージェントメンション",
      "excalidraw-export-grid": "グリッドのエクスポート",
      "excalidraw-highlight-words": "単語のハイライト",
      "excalidraw-insert-equation": "数式の挿入",
      "excalidraw-paste-table": "表の貼り付け",
      "excalidraw-select-branch": "ブランチの選択",
      "comfyui-compare-workflows": "ワークフローの比較",
      "comfyui-trace-inputs": "入力のトレース",
      "squoosh-batch-compression": "複数画像の一括圧縮",
      "squoosh-choose-background": "背景の選択",
      "squoosh-crop-freely": "自由クロップ",
      "squoosh-limit-size": "ファイルサイズ制限",
      "squoosh-presets": "圧縮レシピ",
      "simple-sidebar": "シンプルサイドバー",
      "browser-element-picker": "ブラウザ要素ピッカー",
      inbox: "受信トレイ",
      "last-project": "最後のプロジェクトで新規チャット",
      "code-server-ask-selection": "選択したコードについて質問",
      "code-server-modern-workbench": "モダンワークベンチ",
      "code-server-vertical-tabs": "垂直タブ",
      "code-server-route-comments": "コメントのルーティング",
      "zed-agent-tasks": "Zedから質問",
      "zed-compare-syntax": "構文の比較",
      "zed-open-workspace": "ワークスペースを開く",
      "rscode-pr-map": "プルリクエストマップ",
      "rscode-peel-stack": "スタックのレイヤー表示",
      "zed-cursor-mode": "Cursorモード",
      "ghostty-assistant-handoff":
        "アシスタントへのスクロールバック・画面引き継ぎ",
      "ghostty-fix-this-error": "エラーを修正",
      "ghostty-natural-language-terminal": "コマンドの提案",
      "ghostty-toggle-tabs": "タブの切り替え",
      "opencode-diff-bookmarks": "差分ブックマーク",
      "opencode-review": "進捗のレビュー",
      "openclaw-prompt-preflight": "送信前チェック",
      "openclaw-session-brief-export": "引き継ぎ情報のコピー",
      "opendaw-select-alternates": "一定間隔のノートを選択",
      "opendaw-strip-silence": "無音部分の削除",
      "helio-arpeggio-patterns": "アルペジオパターン",
      "helio-custom-scale": "カスタムスケール",
      "hyperframes-copy-chapters": "チャプターをコピー",
      "hyperframes-linked-narration": "ナレーションの差し替え",
      "appflowy-agent-mentions": "エージェントメンション",
      "appflowy-assistant": "選択したテキストについてアシスタントに質問",
      "appflowy-export-markdown": "Markdownエクスポート",
      "memos-carry-unfinished": "未完了タスクの引き継ぎ",
      "memos-split-headings": "見出しで分割",
      "gridcraft-compare-sheets": "シートの比較",
      "gridcraft-unpivot-columns": "列のアンピボット",
      "univer-match-names": "名前の照合",
      "univer-agent-mentions": "エージェントメンション",
      "univer-compare-sheets": "シートの比較",
      "univer-formula-auditor": "数式の監査",
      "univer-split-rows": "行の分割",
      "univer-unpivot-columns": "列のアンピボット",
      "univer-highlight-duplicates": "重複のハイライト",
      "univer-quick-pivot": "クイックピボット",
      "univer-keep-latest": "最新データのみ保持",
      "openslide-agent-mentions": "エージェントメンション",
      "openslide-loop-slides": "スライドのループ再生",
      "openslide-print-handouts": "配布資料の印刷",
      "openslide-skip-slides": "スライドのスキップ",
      "openslide-speaker-notes": "スライドタイミングのリハーサル",
      "pdfcraft-agent-mentions": "エージェントメンション",
      "pdfcraft-compare-ocr": "スキャンテキストの比較",
      "pdfcraft-find-blanks": "空白ページの検出",
      "pdfcraft-find-duplicates": "重複ページの検出",
      "dbeaver-assistant": "SQLについてアシスタントに質問",
      "dbeaver-copy-mermaid": "Mermaidをコピー",
      "dbeaver-query-studio": "クエリスタジオ",
      "posthog-pin-baseline": "ベースラインを固定",
      "zen-agent-split-view": "エージェントスプリットビュー",
      "zen-ask-my-tabs": "タブを横断して質問",
      "zen-link-scrolling": "スクロールの連動",
      "zen-smart-history": "過去の訪問履歴を検索",
      "zen-snooze-tabs": "タブのスヌーズ",
      "zen-tab-cleanup": "非アクティブなタブをアーカイブ",
      "zen-website-redesign": "サイト閲覧スタイル",
      "brave-ask-my-tabs": "選択したタブの比較",
      "drawio-loose-connectors": "外れたコネクタを確認",
      "drawio-compare-revisions": "バージョンを比較",
      "rustyfiles-compare-folders": "フォルダーの比較",
      "syncthing-sync-help": "同期レポートをコピー",
      "syncthing-test-ignores": "除外設定のテスト",
      "mail-priority-inbox": "優先トレイ",
      "mail-split-pane": "閲覧ペインの分割",
      "mail-compose-dock": "ドッキング作成画面",
      "mail-unanswered-questions": "未回答の質問",
      "clips-copy-chapters": "チャプターをコピー",
      "clips-loop-selection": "選択範囲をループ再生",
      "calendar-conflict-preview": "予定重複のプレビュー",
      "calendar-focus-blocks": "フォーカスブロック",
      "calendar-meeting-briefs": "ミーティング前ブリーフィング",
      "super-productivity-freshstart": "期限超過タスクの再スケジュール",
      "super-productivity-focus3": "今日の3大タスク",
      "super-productivity-quick-capture": "クイックキャプチャ",
      "lapce-review-changes": "変更のレビュー",
      "codeedit-review-changes": "変更のレビュー",
      "mailspring-split-inbox": "受信トレイの分割",
      "chrome-devtools-quick-ports": "開発サーバープリセット",
      "chrome-devtools-responsive-bar": "レスポンシブビューポートバー",
      "mailspring-check-recipients": "宛先の確認",
      "mailspring-palette": "メールコマンド",
      "mailspring-smart-followups": "フォローアップ通知",
      "storybook-story-jump": "クイックストーリー移動",
      "storybook-viewport-bar": "レスポンシブビューポートバー",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "「表示」→「外観」で Darkroom を選び、フローティングパネルと細いツールバーを使えます。",
      "figcraft-pdf-page-order":
        "「ファイル」でキャンバス上のフレームを移動せずに PDF の順序を変更します。",
      "thread-notifications":
        "スレッドを右クリックして、その会話だけに通知、サウンド、ミュートを設定します。",
      "thread-compaction":
        "T3 Code のスレッドごとに残す履歴を選び、短い引き継ぎメモでループを開始できます。",
      captains:
        "エージェントとスレッドをサイドバーの上部にまとめます。作者は @be_arsh です。",
      foyer: "対応が必要な作業を一覧する",
      "foyer-fleet": "キャンバスにチャットを並べる",
      "foyer-activity": "エージェントが読み書きしたファイルを追う",
      "j3-code":
        "既定の1行コンパクトチャット、ガラス調のワークスペース、/ メニューでのスキル先頭表示、確認付きの完了チャットアーカイブ。ワークスペースパネルと画像スイッチャーも含まれます。",
      "workspace-panel":
        "ワークスペース詳細と使用量を折りたたみ可能なセクションにまとめた J3 風のコンパクトな右サイドパネル。標準のスレッド詳細コントロールから開けます。",
      "image-switcher":
        "デスクトップ版 T3 Code で開いた画像グループを、プレビュー下の名前付きボタンから直接切り替えられます。矢印キーも引き続き使えます。",
      "excalidraw-run-diagram":
        "再生ボタンを押すと、光の点が図の矢印に沿って進みます。",
      "mailspring-check-recipients":
        "Mailspring をインストール済みの方へ。全員への返信になっていることに気づいたら、送信前に宛先を差出人だけに変更できます。",
      "mailspring-palette":
        "Mailspring をインストール済みの方へ。操作を入力して、選択したメッセージに適用できます。",
      "mailspring-smart-followups":
        "Mailspring をインストール済みの方へ。送信後に返信がないスレッドを確認し、ワンクリックで通知を延期したり、フォローアップの下書きを作成したりできます。",
      "mailspring-split-inbox":
        "Mailspring をインストール済みの方へ。ニュースレターを別の画面に分けて、受信トレイでは人とのやり取りに集中できます。",
      "drawdb-copy-join": "2 つのテーブル間の最短の SQL JOIN をコピーします。",
      "drawdb-find-unindexed-keys":
        "一致するインデックスがない外部キーを見つけます。",
      "actual-budget-check-balances":
        "読み込む前に、YNAB の完全な JSON エクスポートで口座の残高と取引の合計を比べます。",
      "actual-budget-find-repeats":
        "口座、支払先、日付、金額をもとに、重複の可能性がある支払いや入金を見つけます。",
      "stackedit-paste-table":
        "表計算シートのセル範囲をエディターに貼り付けて Markdown の表を作成します。",
      "stackedit-check-anchors":
        "プレビューの見出しリンクを右クリックして、リンク切れを探し、該当する Markdown に移動します。",
      "mermaid-rename-node":
        "ノード ID を変更する前に、影響するすべての行を確認できます。",
      "mermaid-number-edges":
        "フローチャートの矢印の横にある番号をクリックすると、対応するコードの行へ移動できます。",
      "plannotator-check-overlaps":
        "フィードバックを送る前に、同じ語句に対する編集どうしを行き来できます。",
      "plannotator-check-anchors":
        "リンク先のないリンクから Markdown 内の該当箇所へ移動できます。",
      "open-webui-compare-answers":
        "同じ質問への2つの回答で、どの単語や行が変わったかを確認できます。",
      "open-webui-collect-code":
        "回答内のすべてのコードブロックを順番に1つのMarkdownファイルにまとめてダウンロードします。",
      "svgedit-select-matching-paint":
        "塗りまたは線の色が同じ、表示中でロックされていない図形を選択できます。",
      "svgedit-merge-shades":
        "似た塗りの色をプレビューで確認して、まとめる色を選べます。変更は一度に元に戻せます。",
      "graphviz-trace-branch":
        "DOT ソースを書き換えずに、選択したノードから到達できないノードを確認できます。",
      "graphviz-shortest-route":
        "2 つのノード間で辺の数が最も少ない経路を確認できます。",
      "jsoncrack-create-patch":
        "JSONの2つのバージョンを比べ、変更点をパッチとしてコピーまたはダウンロードできます。",
      "jsoncrack-find-outliers":
        "配列を右クリックして、キーが欠落しているオブジェクトや値の型が一致しないオブジェクトへ移動します。Escape キーで解除します。",
      "dbeaver-compare-results":
        "2つのSQL結果を一意の列で照合し、追加、削除、変更されたセルを見つけられます。",
      "figcraft-check-tap-zones":
        "小さすぎるタップ領域を見つけ、広げると重なるものを確認できます。",
      "openpencil-preview-breakpoints":
        "1つのオートレイアウトフレームを、スマホ、タブレット、デスクトップの幅で並べて比べられます。",
      "openslide-speaker-teleprompter":
        "次のスライドと経過時間を確認しながら、自動でスクロールする発表者ノートを読めます。",
      "hyperframes-zoom-clicks":
        "録画のクリックログを使って、クリックした操作箇所を拡大します。",
      "pdfcraft-interleave-scans":
        "表面の束と逆順の裏面の束を、正しいページ順の1つのPDFに結合します。",
      "pdfcraft-split-spreads":
        "1枚の画像に2ページ収まった本のスキャンを、順番通りに読める単一ページへ分割します。",
      "jspaint-mirror-brush":
        "左右または上下のミラー描画で、対称な形をひと筆で描きます。",
      "jspaint-tile-preview":
        "中央のタイルを描きながら、つなぎ目のないパターンを3x3グリッドでリアルタイムに確認します。",
      "deckcraft-estimate-pacing":
        "ノートを読み上げる時間が、スライドの表示時間より長くなるスライドを見つけられます。",
      "vscode-code-move":
        "移動したコードが新しいファイルへ動く様子を見てから、残った部分を読めます。",
      "vscode-canvas":
        "開いているファイルを、インポート関係を線で結んだカード上で編集できます。",
      "deckcraft-flag-overflow":
        "自動調整後も文字が枠からはみ出しているテキストボックスに移動します。",
      "wordcraft-find-repeats": "文書内で同じ内容の段落を順に移動します。",
      "wordcraft-check-acronyms":
        "正式名称を示す前に使われている略語を見つけます。",
      "vscode-live-component":
        "React のコード内で数値をドラッグすると、すぐ下のコンポーネントが変化します。",
      "vscode-agent-workbench":
        "コードの横でチャットし、コンパクトなダーク表示のまま専用のAgentsウィンドウに切り替えられます。",
      "vscode-pr-map":
        "プルリクエストの各ファイルをタイルで表示し、差分へズームします。",
      "vscode-peel-stack":
        "積み重なったプルリクエストを1つの差分で読み、その中から1つを取り出せます。",
      "designcraft-size-cover":
        "無線とじの本の背幅、折り位置、表紙全体のサイズを計算します。",
      "designcraft-weigh-copies":
        "1 部または印刷部数全体の用紙の重さを見積もります。",
      "cadcraft-total-paths":
        "切断の見積もり用に、線分、円弧、円、ライトウェイトポリラインの長さをレイヤー別に合計します。ブロックは対象外です。",
      "cadcraft-group-circles":
        "単独の円を直径で比較し、中心座標をレイヤー別にコピーします。",
      "filmcraft-copy-chapters":
        "マーカーから YouTube 動画用のチャプタータイムスタンプをコピーします。",
      "filmcraft-zoom-clicks":
        "記録したクリックを動画クリップ上の編集可能なズームキーフレームに変換します。",
      "zed-test-screenshot":
        "失敗したスクリーンショットを Playwright テストのすぐ下に表示し、ドラッグして比較できます。",
      "ghostty-tag-agent":
        "ターミナルのエラーを @claude や @codex に質問し、提案されたコマンドの変更も頼めます。",
      "soundcraft-select-alternates":
        "MIDI ノートを音程ごとに 1 つおきに選択してベロシティを調整します。",
      "soundcraft-strum-chords":
        "MIDI コードの発音を低音から高音、または高音から低音の順に一度にずらします。",
      "materialcraft-find-dead-ends":
        "マテリアルのどの出力にもつながらない分岐に移動します。",
      "materialcraft-trace-impact":
        "選択したノードから影響を受ける各出力までの最短経路を表示します。",
      "effectcraft-find-gaps":
        "ワークエリア内で、有効な映像レイヤーがない区間を見つけます。",
      "effectcraft-find-busy-frames":
        "ワークエリア内で、映像レイヤーが最も多く重なる区間へ移動できます。",
      "notecraft-show-backlinks":
        "今のページへリンクしている、ほかのページの段落へ移動できます。",
      "notecraft-find-broken-links":
        "ノートブックの検索中の範囲で、存在しないページへのリンクを見つけられます。",
      "mailcraft-split-inbox":
        "MailCraftのサンプル受信トレイでDirectタブとListsタブを試してください。Macでは、このmodを追加する前にMailCraftを終了してください。アプリが再構築されます。browser editionでは保存済みの.emlファイルと.mboxファイルをインポートできますが、ここでライブの受信トレイへの接続はできません。",
      "mailcraft-check-audience":
        "全員に返信する際、前回の返信以降に追加された宛先を外部・類似アドレス確認と合わせて強調表示します。",
      "figcraft-explode-layers":
        "フレームを 3D で傾け、レイヤーの間を広げて下にあるものを確認できます。",
      "vectorcraft-compare-gaps":
        "選択した図形の並びの中で、1つだけ間隔が不揃いな箇所をキャンバス上で直接マークします。",
      "vectorcraft-flag-fractional-edges":
        "選んだ書き出しサイズで、端がピクセルの間にかかる図形を見つけられます。",
      "lightcraft-focus-peaking": "鮮明な輪郭を強調してピントを確認します。",
      "lightcraft-blink-compare":
        "まったく同じパンとズームで2枚の写真を切り替え、わずかなピントや露出の違いを際立たせます。",
      "solidcraft-check-bed-fit":
        "部品が3Dプリンターに収まるかを、6つの向きで確認できます。",
      "solidcraft-compare-blanks":
        "角材と丸棒のそれぞれで、削り取る材料の量を比べられます。",
      "texturecraft-check-seams":
        "テクスチャを繰り返したときに継ぎ目が見えそうな、合っていない端を見つけられます。",
      "texturecraft-budget-maps":
        "テクスチャが使うグラフィックスメモリの推定量を、フル解像度と半分の解像度で比べられます。",
      "photocraft-keep-the-warp":
        "スマートオブジェクトで Replace Contents を使っても、4 × 2、2 × 4、4 × 4 のワープを保持します。",
      "photocraft-turbo":
        "レイヤー付きPSDの読み込み、レイヤー合成、PNGの書き出し、バイキュービック法によるサイズ変更を高速化します。",
      "photocraft-check-fringes":
        "切り抜きの周りの明るいフチや暗いフチを見つけ、Select and Maskで1つずつ移動できます。",
      "photocraft-smooth-brush":
        "速いブラシストロークをより丸く、ギザギザを減らします。",
      "posthog-rotate-dashboards":
        "共有画面で順に表示するダッシュボードと、切り替える間隔を選べます。",
      "opendesign-comments":
        "コメントで@Claudeをメンションすると、デザインを開いたままフィードバックをもらえます。",
      "opendesign-check-tap-targets":
        "現在のプレビューサイズで小さなボタンやリンクを探します。",
      "presenton-comments": "@Claude にスライドの改善を依頼します。",
      "presenton-flag-overflow": "テキストが見切れているスライドに移動します。",
      "pireel-import-captions":
        "Import SRT をクリックして .srt ファイルを選び、編集可能な字幕をタイムラインに追加します。",
      "pireel-correct-all":
        "字幕のタイミングを変えずに、各字幕の中で繰り返されるテキストを置き換えます。",
      "musescore-find-parallels":
        "2つのパートが同時に始まる単音を演奏する箇所で、平行5度と平行8度を見つけます。",
      "musescore-check-page-turns":
        "演奏者が譜めくりをする時間が足りない箇所を見つけられます。",
      "kdenlive-cut-pauses":
        "無音の隙間を取り除いた、引き締まったタイムラインのコピーを作成します。",
      "kdenlive-vertical-copy":
        "横長のプロジェクトを、クリップごとに調整できる 9:16 のコピーに変換します。",
      "audacity-detect-plosives":
        "音声録音の破裂音やボンという音にラベルを付けて、ひとつずつ修正できます。",
      "audacity-tame-sibilance": "音声録音の耳障りなS音やシュ音を和らげます。",

      "excalidraw-code-window":
        "Excalidraw のスケッチ内でコードの構文を色分けします。",
      "super-productivity-focus3":
        "Todayで3つのタスクに星を付けると残りが折りたたまれ、緊急のタスクは表示されたままになります。",
      "squoosh-batch-compression":
        "ファイルサイズを比較し、JPEG を個別に保存するか、1 つの ZIP ファイルにまとめて保存できます。",
      "opencode-review": "ファイルを確認済みにして次の差分に移動します。",
      "figcraft-classic-tools":
        "ツールを上部に固定し、左にレイヤー、右にデザイン設定を表示します。",
      "photocraft-history-wipe":
        "仕切りをドラッグして、キャンバスと履歴に固定した状態を比較できます。",
      "photocraft-clean-cutout":
        "macOS 14 以降の Agent-Native Desktop で Apple の被写体検出を使えます。単体版の PhotoCraft では独自の切り抜き機能を使います。",
      "pdfcraft-compare-ocr":
        "スキャンしたPDFのテキストを新しいOCR結果と比べ、選んだ修正だけを反映できます。",
      "hyperframes-linked-narration":
        "別テイクを試聴し、字幕と音声をまとめて差し替えられます。",
      "appflowy-export-markdown":
        "ページやスペースを、見出し、チェックリスト、シンプルな表、コードを含めてMarkdownに書き出せます。",
      "excalidraw-paste-table":
        "コピーしたスプレッドシートのセルを貼り付けるだけで、編集可能なホワイトボードの表に変換できます。",
      "univer-compare-sheets":
        "シートの 2 つのバージョンを比べて、どの値が変わったかを正確に確認できます。",
      "univer-formula-auditor":
        "数式を順にたどり、入力セルと、結果を直接使っているセルを強調表示できます。",
      "univer-match-names":
        "2 つのリスト間で「Acme, Inc.」と「ACME Incorporated」を対応付け、曖昧な一致は確認用に残すことができます。",
      "univer-split-rows":
        "カンマ区切りのゲストリストを 1 人につき 1 行に変換し、イベントの詳細も各行にコピーできます。",
      "univer-unpivot-columns":
        "顧客名を残したまま、月ごとの列を日付と売上の行に変換できます。",
      "excalidraw-tidy-diagram":
        "絡まったフローチャートを、矢印をつないだまま、読みやすい行に整えられます。",
      "excalidraw-slides":
        "矢印キーでフレーム間を移動し、Esc でキャンバスに戻ることができます。",
      "appflowy-assistant": "ページ上の選択したテキストについて質問できます。",
      "excalidraw-agent-mentions":
        "図のコメントで@Claudeや@ChatGPTをメンションし、抜けている手順を尋ねられます。",
      "excalidraw-export-grid":
        "PNGやSVGに書き出すとき、図の背景のグリッドを残せます。",
      "excalidraw-highlight-words":
        "段落を個別のボックスに分けずに、締め切りだけを黄色でマークできます。",
      "excalidraw-insert-equation":
        "LaTeX の分数を入力すると、ボード上で再び開いて編集できる鮮明な数式が得られます。",
      "drawio-loose-connectors":
        "保存した図で、図形の近くにある未接続の端をメニューバーから見つけます。",
      "drawio-compare-revisions":
        "保存した2つの図の間で、ラベルと接続の変更をメニューバーから確認します。",
      "rustyfiles-compare-folders":
        "メニューバーから、2 つのフォルダにある不足ファイルと変更されたファイルを確認できます。",
      "univer-agent-mentions":
        "セルのコメントで @Claude や @ChatGPT をメンションし、同じスレッドで返信できます。",
      "appflowy-agent-mentions":
        "コメントで、ノートや選択したテキストについて @Claude や @ChatGPT に質問できます。",
      "excalidraw-select-branch":
        "別の枝と共有している図形を動かさずに、フローチャートの枝をまとめてドラッグできます。",
      "gridcraft-compare-sheets":
        "2 つのシート間で、変更、追加、削除された値をハイライトできます。",
      "gridcraft-unpivot-columns":
        "月ごとの列を新しいシートの行に変換し、元のシートはそのまま保持できます。",
      "hyperframes-copy-chapters":
        "動画の説明欄に使うチャプター名とタイムスタンプをコピーできます。",
      "memos-carry-unfinished":
        "メモの未完了タスクだけを引き継いだ、リンク付きの下書きを作成できます。",
      "memos-split-headings":
        "Markdown の見出しごとに、内容を確認してリンク付きのメモを作成できます。",
      "univer-highlight-duplicates":
        "重複した値や行を見つけ、整理したデータを新しいシートにコピーできます。",
      "univer-quick-pivot":
        "売上を地域と月でどうまとめるかを選び、合計を新しいシートに出せます。",
      "posthog-pin-baseline":
        "読み込み済みの数値タイルの値を固定し、ダッシュボードの更新で何が変わるか確認できます。",
      "univer-keep-latest":
        "各 ID の最新の行を保持し、古い行は参照用に保存できます。",
      "design-check-tap-zones":
        "小さすぎるタッチターゲットや重なっているタッチターゲットをハイライトできます。",
      "design-stress-text": "デザインを変更せずに、ラベルを 35% 長くできます。",
      "figcraft-simulate-colorblindness":
        "デザインの色を変えずに、4種類の色覚での見え方を確認できます。",
      "openpencil-merge-shades":
        "アイコン一式の中から似た塗りや線を、各グループで最もよく使われている色合いにそろえます。",
      "openpencil-simulate-colorblindness":
        "色の感じ方が異なる人にデザインがどう見えるかをプレビューできます。",
      "openslide-print-handouts":
        "PDFの各ページに、スライドを3枚と罫線付きのメモ欄を並べます。",
      "pdfcraft-find-duplicates":
        "結合したPDFの重複を見つけ、残すページを選べます。",
      "photocraft-layer-names":
        "画像を変えずに選んだレイヤー名の一部を置き換えます。",
      "openpencil-copy-all-text":
        "フレームや複数のレイヤーの文章を翻訳用にコピーできます。",
      "pdfcraft-find-blanks":
        "両面スキャンで空白と思われるページを確認し、選択したページだけを削除します。",
      "figcraft-original-tabs": "デザインファイルごとにタブを開きます。",
      "figcraft-agent-mentions":
        "デザインのコメントで Claude や Codex をメンションします。",
      "chrome-devtools-responsive-bar":
        "ローカルページをビューポートの端からはみ出させている要素を見つけます。",
      "figcraft-compare-gaps":
        "カードの列の中で、1つだけ不揃いな間隔を見つけます。",
      "figcraft-export-presets":
        "レイヤーやフレームに1x、2x、3xのPNG書き出しをまとめて追加できます。",
      "figcraft-merge-shades":
        "選択範囲内の似た塗りの色をまとめ、意図した色の違いは残します。",
      "figcraft-stress-test-text":
        "ラベルを35%伸ばして、デザインを翻訳したときにどのボタンが崩れるかを確認します。",
      "figcraft-swatch-pinning":
        "お気に入りのカラースウォッチをカラーピッカーに固定し、他のファイルでも再利用できます。",
      "openpencil-agent-mentions":
        "デザインのコメントで @Claude や @ChatGPT をメンションして、テキストやレイアウトを編集してもらいます。",
      "openpencil-remap-fonts":
        "書体を変更し、足りないウェイトの代わりを選べます。",
      "openpencil-spacing-guides":
        "何かを動かす前に、図形の間隔をピクセル単位で測ります。",
      "openpencil-stress-test-text":
        "フレームのコピーで、アクセント記号付きの長めのラベルをプレビューし、翻訳前に文字切れを見つけます。",
      "openslide-agent-mentions":
        "スライドのコメントで @Claude や @ChatGPT をメンションして、選択したテキストや領域への提案をもらいます。",
      "openslide-loop-slides":
        "ループを開始するスライドと各スライドの表示時間を選びます。",
      "openslide-skip-slides":
        "技術的なスライドを資料から削除せずに、講演の短縮版を発表できます。",
      "openslide-speaker-notes":
        "スライドごとに制限時間を設定し、リハーサルで長引くスライドを確認できます。",
      "pdfcraft-agent-mentions":
        "PDFのコメントで、条項について @Claude や @ChatGPT に質問します。",
      "storybook-story-jump":
        "上部のバーからストーリーを選び、ローカルのStorybookで開けます。",
      "storybook-viewport-bar":
        "ストーリーがモバイル、タブレット、全幅の画面に収まるか確認できます。",
      "comfyui-compare-workflows":
        "Workflow を開いて、シード、ステップ、サンプラー、リンクを別のJSONファイルと比較します。",
      "comfyui-trace-inputs":
        "ノードを右クリックすると、そのノードへの入力元をすべて選択できます。Esc を押すと解除します。",
      "openpencil-export-sets":
        "選んだ各レイヤーを、SVGと3サイズのPNGで1つのZIPに書き出せます。",
      "clips-copy-chapters":
        "編集したチャプターをプレビューし、YouTube のタイムスタンプとしてコピーします。",
      "clips-loop-selection":
        "選択した文字起こし箇所を、Escape を押すまで繰り返し再生します。",
      "opendaw-strip-silence":
        "ボーカルテイク間の無音部分をカットし、すべてのフレーズを拍に合ったまま保ちます。",
      "photocraft-separate-texture":
        "写真レイヤーを質感と色調に分け、それぞれを別々にレタッチできます。",
      "super-productivity-freshstart":
        "期限を変えずに、遅れているタスクをまとめて予定し直せます。",
      "photocraft-darkroom":
        "暗いワークスペースとフローティングパネルで、写真を広く表示できます。",
      "photocraft-agent-mentions":
        "レイヤーについて@Claudeや@Codexに質問し、そのコメントスレッドで返信を受け取れます。",
      "brave-ask-my-tabs":
        "選んだタブを1つの質問にまとめ、共有する前に出典と表現を確認します。",
      "compositor-compare-edits":
        "メニューバーから、保存済みの2つのプロジェクトや画像を、仕切りをドラッグして比較します。",
      "helio-arpeggio-patterns":
        "選択したコードで5種類のアルペジオパターンを試せます。",
      "helio-custom-scale":
        "編集できるブルーススケールを追加します。カスタムスケールをまだ追加していない場合に使ってください。",
      "opendaw-select-alternates":
        "ノートを2つ、3つ、4つに1つの間隔で選び、まとめて編集できます。",
      "squoosh-choose-background":
        "JPEG を書き出す前に、透明なロゴを正確なブランドカラーの上に置きます。",
      "squoosh-crop-freely":
        "残したい部分の周りに切り取り枠をドラッグし、切り取った画像そのもので両方のエンコーダーを比較します。",
      "squoosh-limit-size":
        "ファイルサイズの上限に収まるよう、JPEG、WebP、AVIFの画質を自動で調整できます。",
      "squoosh-presets":
        "Web 画像、アバター、SNS 投稿向けのレシピを選んでから画質を微調整します。",
      "zen-agent-split-view":
        "Zenのサイドバーで、今のページの横にAgent-Nativeを開けます。",
      "zen-ask-my-tabs":
        "質問したいタブを選び、アシスタントに共有する内容を確認できます。",
      "zen-link-scrolling":
        "ドキュメントの2つのバージョンを分割ビューで一緒にスクロールします。",
      "zen-snooze-tabs":
        "調査用のタブを明日の朝までしまっておき、元のワークスペースで再び開きます。",
      "zen-tab-cleanup":
        "重複したタブや使われていないタブを一度に閉じ、あとで復元できます。",
      "zen-website-redesign":
        "特定のサイト用に、文字サイズとコントラストの設定を保存します。",
      "immich-selection-focus":
        "写真を選んでいる間、選択していないサムネイルを暗く表示します。",
      "immich-thumbnail-privacy":
        "ホバーするかキーボードでフォーカスすると、各写真が表示されます。",
      "syncthing-sync-help":
        "フォルダ名、パス、デバイス ID を省略したレポートを確認します。",
      "super-productivity-quick-capture":
        "タスク、日付、#project、所要時間を1行で入力します。Enter キーで保存します。",
      "syncthing-test-ignores":
        "保存する前に、相対パスを Ignore Patterns に貼り付けて最初に一致するルールを確認します。",
      "immich-compare-details":
        "2枚の写真を同時に拡大・移動し、同じ場所を並べて比べられます。",
      "immich-rank-sharpness":
        "残す写真を選ぶ前に、よく似た写真のうちディテールが最も鮮明なものを確認できます。",
      "dbeaver-copy-mermaid":
        "編集可能なデータベース関係図を README に直接貼り付けます。",
      "ghostty-toggle-tabs":
        "Command+B を押すと Ghostty の直前のタブに戻り、もう一度押すと元に戻ります。",
      "zed-compare-syntax":
        "書式変更だらけのファイルの中で、変更された 1 つの式を確認できます。",
      "zed-open-workspace":
        "VS Code のワークスペースファイルを開くと、ローカルのプロジェクトフォルダがすべて Zed に揃って表示されます。",
      "rscode-pr-map":
        "変更された全ファイルをフォルダ別のタイルで俯瞰し、クリックでネイティブ差分を開きます。",
      "rscode-peel-stack":
        "コミットやブランチのスタックを1つの差分として読み、任意のレイヤーを個別に確認します。",
      "code-server-vertical-tabs":
        "縦型サイドバーで、エディターグループごとに開いているファイルを検索できます。",
      "mail-priority-inbox": "重要な会話を先に表示します。",
      "calendar-conflict-preview":
        "重なっている予定を確認し、保存する前に別の時間を2つまで試せます。",
      "mail-split-pane":
        "左に受信トレイを表示したまま、選んだ会話を右側で読めます。",
      inbox: "返答、プランの確認、承認が必要なチャットを確認できます。",
      "calendar-focus-blocks":
        "集中したい時間の長さを選び、カレンダーの空き時間を見つけられます。",
      "mail-compose-dock": "受信トレイを見ながら下書きを作成できます。",
      "mail-unanswered-questions": "下書きでまだ答えていない質問に気づけます。",
      "calendar-meeting-briefs":
        "予定をもとに、非公開のブリーフィングを用意できます。",
      "dbeaver-assistant": "実行せずに、選択した SQL について質問できます。",
      "last-project":
        "⌘N を押すと、現在または直近のプロジェクトでチャットを開始できます。利用できるプロジェクトがない場合は、1 つ選んでください。",
      "codeedit-review-changes":
        "メニューバーからコードの変更を 1 つずつ確認し、確認したものに印を付けられます。",
      "ghostty-assistant-handoff":
        "Cmd+Shift+Aでターミナル履歴のファイルのパスを、Cmd+Option+Aで現在の画面だけのファイルのパスをコピーできます。",
      "ghostty-fix-this-error":
        "エラーを選択して ⇧⌘I を押すと、Agent-Native に修正方法を尋ねられます。",
      "ghostty-natural-language-terminal":
        "⌘I を押してやりたいことを説明すると、Agent-Native にシェルコマンドを提案してもらえます。",
      "lapce-review-changes":
        "メニューバーからコードの変更を 1 つずつ確認し、確認したものに印を付けられます。",
      "openclaw-prompt-preflight":
        "プロンプトを送る前に、危険なコマンドに関する警告を確認できます。",
      "openclaw-session-brief-export":
        "最初の依頼と最新のメッセージの抜粋を、編集できる引き継ぎメモとしてコピーできます。",
      "opencode-diff-bookmarks":
        "後で見返したい diff ハンクを固定し、ワークスペース全体でレビュー済みのファイルを把握できます。",
      "zed-agent-tasks":
        "選択したコードをファイル名と行番号付きで保存し、アシスタントに質問できるようにします。",
      "code-server-ask-selection":
        "選択したコードをファイル名と一緒にコピーして、チャットで質問できます。",
      "code-server-modern-workbench":
        "ツールバーをサイドバーの上に移動し、Cmd+K を押して選択したコードについてエージェントに質問できます。",
      "dbeaver-query-studio":
        "小さめのツールバーとコンパクトな縞模様の行で、SQL と結果をより多く表示できます。",
      "zed-cursor-mode":
        "使い慣れた VS Code や Cursor のショートカットで、Cursor のライトテーマとダークテーマが使えます。",
      "code-server-route-comments":
        "// @Claude や // @ChatGPT のレビューメモを、適用前に確認できる的を絞った編集に変換します。",
      "immich-library-shortcuts":
        "Alt + Shift + 1, 2 または 3 を押して、写真、アルバム、お気に入りを開きます。",
      "zen-smart-history":
        "キーボード操作で、指定した期間内の特定サイトの履歴を検索します。",
      "chrome-devtools-quick-ports":
        "Vite、Next.js、Astro、Storybook の localhost アドレスをワンクリックで入力します。ポートのスキャンは行いません。",
    },
    modImages: {
      figcraft: {
        before: "選択したレイヤーの下に浮かぶツールバー",
        after: "同じレイヤーを選択したまま上部に固定したツールバー",
      },
      pdfcraft: {
        before: "元の請求書番号を保持",
        after: "修正した合計金額を置換対象に選択",
      },
      hyperframes: {
        before: "元の字幕と比較できる新しいテイク",
        after: "更新された字幕と録音、取り消しボタン",
      },
    },
    freeAlternative: "{{product}} に代わる無料のオープンソースアプリ",
    installCount_one: "{{formatted}}件のインストール",
    installCount_other: "{{formatted}}件のインストール",
    modInstallOptions: "ターミナルまたはエージェントを使う",
    skillInstall: "スキルでインストール",
    installSkill: "まずスキルをインストール",
    terminalInstall: "ターミナルからインストール",
    excalidrawIntro:
      "共有ホワイトボードにフローチャートを描けます。「Tidy diagram」を追加してつながった図形を整列させたり、スプレッドシートのセルを編集可能な表として貼り付けたりできます。",
    otherAlternatives: "{{product}} に代わるその他のアプリ",
    sourceChecked: "{{date}} 確認",
    openpencilIntro:
      ".fig ファイルを開き、手元の端末でレイヤーを編集できます。Agent-Native で OpenPencil に Mod を追加すると、フォントを割り当て直したり、レイヤー間の距離を表示したりできます。",
    figcraftIntro:
      "作成した画面をつないで、クリックできるプロトタイプを作成できます。Agent-Native で FigCraft に Mod を追加すると、タップ領域が小さすぎる箇所を見つけたり、長いラベルが収まるか試したりできます。",
    photocraftIntro:
      "レイヤーとマスクを使って写真を編集できます。Agent-Native で PhotoCraft に仕切り線を追加すると、線をドラッグして編集中の写真を以前のバージョンと見比べられます。",
    modDetail: {
      about: "{{app}} について",
      more: "{{app}} のその他の Mod",
      alternativeInfo:
        "{{app}} は {{product}} に代わるオープンソースのアプリです。無料でダウンロードし、Agent-Native でカスタマイズできます。",
      appInfo:
        "{{app}} を無料でダウンロードし、Agent-Native でカスタマイズできます。",
      unavailable: "{{name}}は現在インストールできません。",
      spedUp: "録画は早送りしています。",
      get: "この Mod を入手",
      forApp: "{{app}} 用",
      selectMod: "{{app}} のページで Mod から「{{name}}」を選びます。",
      before: "変更前",
      after: "変更後",
      figcraft:
        "「View → Panels」で「Classic UI」を選びます。左側でレイヤーを選択し、右側で塗りを調整します。同じメニューから元の表示に戻しても、キャンバス上の配置は変わりません。 ツールバーがコンパクトに表示される場合は、エディターの幅を広げてください。",
      pdfcraft:
        "OCR Verify で埋め込みテキストと新しいスキャン結果を比較します。請求書番号はそのままにし、修正した合計金額を選んで変更を適用します。",
      hyperframes:
        "「Narration」で字幕を選び、その行を編集してから録音を選びます。両方のテイクを聴き、新しいテイクが次のキューまでに収まるか確認します。変更を適用すると、テキストと音声が同時に更新されます。",
      host: "{{app}} 用の Mod",
    },
    community: {
      all: "すべて",
      official: "公式",
      community: "コミュニティ",
      originLabel: "提供元",
      shelf: "コミュニティ Mod",
      appsShelf: "コミュニティアプリ",
      byCreator: "{{creator}} さん",
      revision: "リビジョン {{revision}}",
      basicPassedDetail: "基本チェックに合格",
      basicFailed: "基本チェックに失敗しました",
      basicPending: "基本チェック保留中",
      basicNotRun: "基本チェック未実行",
      aiPassed:
        "AI はコードに明らかなセキュリティ上の問題を検出しませんでした。",
      aiFailed: "Agent-Native AI スキャンで問題が見つかりました",
      aiPending: "Agent-Native AI スキャン保留中",
      securityChecks: "セキュリティチェック",
      loadingChanges: "変更を読み込み中…",
      changesError: "変更を読み込めませんでした。",
      viewChanges: "コードの変更を表示",
      howChecksBody:
        "チェックで有害なコードを見落とす場合があります。Mod はアプリと同じファイル、アカウント、ツールを使用できます。削除しても実行済みの操作は元に戻りません。",
      t3Access:
        "この Mod は T3 Code のチャット、ファイル、エージェントツールにアクセスできます。",
      accessTitle: "このコードは何ができますか？",
      accessDescription:
        "コミュニティのコードはアプリのあらゆる部分を変更できます。ファイルを読む、コマンドを実行する、インターネット経由でデータを送信する可能性があります。",
      hostWarning:
        "{{creator}} を信頼できる場合にのみインストールしてください。このコードは独立した審査を受けていません。",
      hostWarningAccess: "この Mod は {{app}} で {{access}} を使用できます。",
      loading: "コミュニティ Mod を読み込み中…",
      appsLoading: "コミュニティアプリを読み込み中…",
      loadError:
        "現在コミュニティ Mod を読み込めません。公式 Mod は引き続き利用できます。",
      loadErrorTitle: "コミュニティ Mod を読み込めません",
      empty: "現在コミュニティ Mod は掲載されていません。",
      appsLoadErrorTitle: "コミュニティアプリを読み込めません",
      appsLoadError:
        "現在コミュニティアプリを読み込めません。公式アプリは引き続き利用できます。",
      appsEmpty: "現在コミュニティアプリは掲載されていません。",
      retry: "再試行",
      share: "リンクをコピー",
      copied: "リンクをコピーしました",
      copyFailed: "アドレスバーからリンクをコピーしてください。",
      inspect: "ターミナルで確認",
      homepage: "作成者のホームページ",
      source: "GitHub でソースを表示",
    },
    report: {
      button: "報告",
      title: "この Mod を報告",
      appTitle: "このアプリを報告",
      body: "{{name}} で何が起きたか教えてください。",
      reasonLabel: "問題点は？",
      reasonPlaceholder: "このリビジョンの問題を説明してください。",
      reasonHint: "パスワードや個人情報は含めないでください。",
      send: "報告を送信",
      sending: "送信中…",
      cancel: "キャンセル",
      done: "完了",
      sentTitle: "ご報告ありがとうございます",
      sentBody:
        "このリビジョンを確認します。報告してもインストール済みのコピーは変わりません。不要な場合は Agent-Native で Mod を削除してください。",
      appSentBody:
        "この報告を確認します。インストール済みのコピーは削除するまでコンピューターに残ります。",
      error:
        "報告を送信できませんでした。入力内容は保持されています。少し待って再試行してください。",
      limit:
        "報告が集中しています。入力内容は保持されています。しばらく待って再試行してください。",
    },
    storeName: "アプリと Mod",
    discover: "見つける",
    openInApp: "アプリで開く",
    openInAgentNative: "Agent-Native で開く",
    seeAllMods: "すべての Mod を見る",
    trademarkNotice:
      "すべての商標は、それぞれの所有者に帰属します。掲載は、提携や推奨を示すものではありません。",
    seeAll: "すべて表示",
    featured: "注目のアプリ",
    creative: "クリエイティブツール",
    communication: "コミュニケーション",
    data: "データと図表",
    media: "音声と動画",
    popularMods: "人気のMod",
    searchMods: "Modを検索",
    viewDetails: "見る",
    linuxOnly: "Linux専用",
    overview: "概要",
    sort: "並べ替え",
    category: "カテゴリ",
    stars: "GitHubスター数",
    name: "名前",
    productivity: "仕事効率化",
    documents: "ドキュメントとメモ",
    utilities: "ブラウザとユーティリティ",
    develop: "開発ツール",
    modsShelf: "無料のMod",
    title: "一人ひとりに合わせて変わるアプリ。",
    tagline:
      "無料アプリをそろえました。自分仕様にできるオープンソースアプリもあります。AI エージェントに変更を頼むか、コミュニティの Mod を入れるだけ。お使いの Claude または ChatGPT のプランで使えます。",
    demo: "FigCraft に Mod を2つ入れ、Claude に文字だけを編集するツールを頼みます。",
    appsPageTitle: "無料アプリ（大半がオープンソース）",
    browseAll: "すべてのアプリを見る",
    mods: "無料のモッド",
    framework:
      "Agent-Native フレームワークなら、人とエージェントが同じツールとデータを使って一緒にアプリをカスタマイズできます。",
    download: "macOS版をダウンロード",
    apps: "アプリ",
    reviewHeading: "{{app}} レビュー",
    reviews: "レビュー",
    intro:
      "今使っているアプリの名前で検索すると、無料の代替アプリを探せます。大半はオープンソースで、Mod で機能を追加できるものも多数あります。",
    search: "アプリを検索",
    results: "検索結果",
    more: "その他のアプリ",
    clear: "検索をクリア",
    make: "フレームワークでアプリを開発",
    templates: "動くテンプレートから開始",
    begin: "はじめに",
    all: "すべてのアプリ",
    get: "Agent-Native をダウンロード",
    source: "ソースを見る",
    builtWith: "Agent-Native で作られたアプリ",
    explore: "さらに見る",
    open: "{{app}} を開く",
    desktop: "デスクトッププレビュー",
    web: "ウェブアプリ",
    project: "元のプロジェクト",
    view: "アプリを見る",
    sidebarMod: "チャットを固定し、返信をひと目で確認。",
    pickerMod: "ページ上で変更したい要素をエージェントに指定。",
    cornersMod: "ボタンや入力欄の角を四角くします。",
    scrollMod: "スクロールバーをつかみやすくします。",
    craftTagline: "{{product}} に代わるオープンソースアプリ",
    summaries: {
      handy: "パソコン上の音声認識で、どのアプリにも音声入力できます。",
      openwhispr: "音声入力や録音の文字起こしをパソコン上で行えます。",
      yogurt: "通話を録音し、自分のパソコンで議事録を作成できます。",
      meetily: "会議の録音を文字起こしと要約に変換します。",
      hex: "Hexで音声をオフラインでテキストに変換します。",
      opendesign: "プロトタイプの個々の部分にコメントを付けられます。",
      pireel: "クリップをトリミングし、字幕を付けて MP4 に書き出せます。",
      presenton: "スライドの下書きを、手作業または好きな AI モデルで作れます。",

      anarlog: "会議を録音しながらメモを取れます。",
      kdenlive:
        "Apple シリコン搭載 Mac のマルチトラックタイムラインで動画を編集します。",
      audacity:
        "ポッドキャスト、インタビュー、ナレーションの雑音を減らし、不要な部分をカットできます。",
      "chrome-devtools": "Chromium でローカルのウェブページを調査できます。",
      codeedit: "Swift 製のネイティブエディターでプロジェクトを編集できます。",
      compositor: "Mac でポスターを作り、レイヤーを使って写真を編集できます。",
      helio: "1 つのノートグリッドでメロディーとコードを作れます。",
      immich: "Linux x64 で写真や動画をローカルに整理できます。",
      lapce: "Rust で書かれた高速なエディターでコードを編集できます。",
      rscode:
        "Rustで再構築されたVisual Studio Code。VS Codeの設定、ショートカット、拡張機能をそのまま使えます。",
      musescore: "楽譜を書き、再生して確かめ、各パートを印刷できます。",
      opendaw: "内蔵の楽器でビートや曲を作れます。",
      drawio: "オフラインでフローチャートやネットワーク図を作成できます。",
      rustyfiles: "Rust で書かれた高速なファイルマネージャーです。",
      storybook: "ローカルの Storybook でコンポーネントを確認、調整できます。",
      appflowy: "ノートとデータベースでプロジェクトを計画。",
      dbeaver:
        "テーブルの閲覧、SQL の実行、データベース間のデータ移動ができます。",
      posthog: "PostHogのダッシュボードを表示。",
      plannotator: "計画に注釈を付けて変更をレビュー。",
      hyperframes: "Web ページを、更新して使い回せる動画に変換できます。",
      clips: "画面を録画して手順を共有。",
      design: "プロンプトから、実際に動く HTML プロトタイプを作れます。",
      mail: "いつもの Gmail でメールを読んで返信できます。",
      calendar: "お使いの Google カレンダーと同期できます。",
      "super-productivity":
        "アカウント不要で、オフラインでもタスクを計画し時間を記録できます。",
      readest: "電子書籍を読み、ハイライトやメモを追加。",
      marimo: "リアクティブな Python ノートブックでデータを分析。",
      drawdb: "データベースのテーブルを設計し、SQL を生成。",
      figcraft: "画面と対話型プロトタイプを設計。",
      photocraft: "写真、マスク、PSDレイヤーを編集。",
      vectorcraft: "ロゴやアイコンを描いたり、写真を図形に変換したりできます。",
      filmcraft: "動画をカットし、音をミックスして字幕を追加できます。",
      lightcraft: "写真を見比べてお気に入りを選び、光と色を調整できます。",
      pdfcraft: "PDF の結合、ページの回転、不要なページの削除ができます。",
      effectcraft: "タイトルを動かし、映像効果をレイヤーで重ねられます。",
      designcraft: "書籍、雑誌、レポートのページをレイアウトできます。",
      wordcraft: "レポートを書き、Word 文書を編集できます。",
      soundcraft: "声と音楽をミックスして、番組を仕上げられます。",
      deckcraft: "PowerPoint のスライドを編集し、発表の練習ができます。",
      cadcraft: "2D 図面を描き、DXF ファイルに正確な寸法を入れられます。",
      gridcraft: "スプレッドシートで予算を立て、売上をグラフにできます。",
      texturecraft: "3Dモデルにテクスチャを描画。",
      materialcraft:
        "ブロックをつないで、3D モデル用の繰り返しテクスチャを作れます。",
      solidcraft:
        "寸法を入れたスケッチから、3D プリント用の部品を設計できます。",
      notecraft:
        "ノートを書いて、スケッチも描けます。ページはアプリ内に残ります。",
      mailcraft:
        "サンプルのメールを試すか、保存済みの.emlファイルと.mboxファイルをインポートしてください。Macでは、GetでMac editionが構築されます。",
      artcraft: "AIで画像と動画を生成。",
      anicraft: "2Dベクターをアニメーション化。",
      fontcraft: "フォントを比較、整理。",
      loopcraft: "ビートを組み曲をアレンジ。",
      stencilcraft: "カット用の型紙を作成。",
      opencode: "好みの AI モデルでコードを作成・編集できます。",
      t3: "Claude Code と Codex をひとつのアプリで。",
      excalidraw: "手描き風のホワイトボードで図をスケッチできます。",
      mermaid: "文章をフローチャートやシーケンス図に変換。",
      squoosh: "画像を圧縮して画質を比較。",
      jsoncrack: "JSONをグラフで操作。",
      "actual-budget": "毎月の予算をパソコン上だけで管理。",
      stackedit: "プレビューしながらMarkdownを執筆。",
      svgedit: "アイコンを描いてSVGを編集。",
      jspaint: "昔ながらのペイントのツールでスケッチやドット絵を描けます。",
      graphviz: "DOT テキストを、入力に合わせて更新される図に変換できます。",
      memos: "メモを書き留めて、タグで探せます。",
      "open-webui":
        "自分のコンピューター上や、接続したプロバイダーのAIモデルとチャット。",
      zen: "ワークスペースと分割表示を備えた Firefox ベースのブラウザです。",
      syncthing: "フォルダを他のデバイスとプライベートに同期。",
      openslide: "ワイド画面のスライドを作成して発表できます。",
      brave:
        "広告とトラッカーをブロックして、より速くプライベートに閲覧できます。",
      univer: "Mac でリストを並べ替え、合計を計算できます。",
      mailspring: "複数アカウントのメールを 1 つの高速な受信トレイで読めます。",
      "code-server": "ブラウザーで動くオープンソースの VS Code です。",
      zed: "高性能なオープンソースのコードエディターです。",
      ghostty:
        "ネイティブなインターフェースの、高速な GPU アクセラレーション対応ターミナルです。",
      openclaw:
        "自分のコンピューターで使えるオープンソースの AI アシスタントです。",
      markmap:
        "Markdownのアウトラインをインタラクティブなマインドマップに変換。",
      worldmonitor: "世界のニュースやできごとを 1 つのライブマップで追えます。",
      openpencil: "Figma ファイルを開き、ローカルのコピーを編集できます。",
      sculta: "3D パーツをモデリングして GLB、STL、STEP で書き出せます。",
      comfyui: "AI 画像を作る手順を保存して再利用できます。",
      pixelorama: "ドット絵を描き、スプライトを1コマずつアニメーション。",
      opencut:
        "タイムラインで動画を編集でき、ファイルはデバイスに保存されます。",
    },
  },
  siteContent: {
    articlesMetaTitle: "AI エージェント活用ガイド",
    articlesPage: "{{page}} ページ目",
    recipeWhen: "いつ",
    howOften: "頻度",
    filterRole: "役割",
    filterAll: "すべて",
    filterEngineering: "エンジニアリング",
    filterProduct: "プロダクト",
    filterDesign: "デザイン",
    filterMarketing: "マーケティング",
    filterRevops: "RevOps",
    filterSales: "営業",
    filterFounders: "創業者",
    filterFinance: "財務",
    filterEmpty: "条件に一致するユースケースはありません。",
    filterClear: "フィルターをクリア",
    browseArticles: "または、{{articles}}でテンプレートや使い方を探せます。",
    articlesLink: "記事",
    whatYouUse: "使用するツール",
    usedFor: "用途",
    whereItBreaks: "限界となる点",
    updatedDate: "更新日：{{date}}",
    publishedDate: "公開日：{{date}}",
    useCases: "ユースケース",
    useCasesDescription: "繰り返しの仕事のためのページをアプリ別に紹介",
    useCasesTitle:
      "Agent-Native アプリと AI エージェントで繰り返しの仕事をこなす",
    useCasesIntro:
      "何度も繰り返す仕事を選ぶか、{{articles}}でテンプレートや使い方を探してください。",
    articles: "記事",
    articlesIntro:
      "AI コーディングツールでの実験と、毎週行う会議・レポート・スライド作成を段階的に助けるガイドです。",
    articleCount_other: "{{count}} 件の記事",
    copyPage: "ページをコピー",
    enlargeImage: "画像を拡大",
    closeImage: "画像を閉じる",
    copyPrompt: "プロンプトをコピー",
    promptHint: "プロンプトを {{app}} の入力欄に貼り付けてください。",
    copyLink: "リンクをコピー",
    copied: "コピーしました",
    copyFailed: "コピーできませんでした。もう一度お試しください。",
    breadcrumb: "パンくずリスト",
    readTime_other: "読了 {{count}} 分",
    partOf: "関連するユースケース：",
    moreArticles: "{{category}} のその他の記事",
    genericMore: "その他の記事",
    showMore: "記事をさらに表示",
    topics: {
      clips: "AI エージェントが使える画面録画、会議、音声入力",
      design: "AI エージェントと作るインタラクティブなプロトタイプ",
      slides: "AI エージェントと作るブランドに合ったプレゼンテーション",
      plans: "AI コーディングエージェント向けの視覚的な計画と振り返り",
      analytics: "自然な言葉での質問、チャート、ダッシュボード",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "AI が利用可能か確認できませんでした。",
    },
    common: { retry: "再試行" },
  },
  language: {
    label: "言語",
    system: "システム",
    systemDescription: "ブラウザーの言語を使用",
    suggestionTitle: "このページを{{language}}で読みますか？",
    suggestionDescription: "ブラウザーの言語は{{language}}です。",
    suggestionSwitch: "{{language}}に切り替え",
    suggestionKeepEnglish: "英語のままにする",
  },
  header: {
    docs: "ドキュメント",
    templates: "アプリ",
    download: "ダウンロード",
    skills: "スキル",
    searchAria: "ドキュメントを検索",
    searchPlaceholder: "ドキュメントを検索...",
    askAssistant: "AIに質問",
    toggleNavigation: "ナビゲーションメニューを切り替え",
    copyLogoSvg: "ロゴ SVG をコピー",
    copyWordmark: "ワードマークをコピー",
    brandAssets: "ブランド素材",
    tryNow: "今すぐ試す",
  },
  footer: {
    download: "ダウンロード",
    pricing: "料金",
    brand: "ブランド",
    privacy: "プライバシー",
    terms: "利用規約",
  },
  feedback: {
    gradeRule:
      "実際に使った人の報告が3件以上あれば評価します。3〜9件は少数のサンプルです。3件未満なら総合評価に含めません。",
    fileRule:
      "第三者が公開したファイルを使います。その形式のプロジェクトが公開されていない場合は、元のアプリで自分たちで10件作り、その旨を明記します。",
    smallSample: "少数のサンプル",
    noPublic: "公開レビューはまだありません",
    onlyOne: "公開レビューはまだ1件のみ",
    onlyTwo: "公開レビューはまだ2件のみ",
    label: "フィードバック",
    placeholder: "このドキュメントをより良くする方法を教えてください。",
    barPositive: "肯定的",
    barMixed: "賛否両論",
    barNegative: "否定的",
    title: "{{name}}について人々が語ること",
    from: "出典: {{sources}}",
    sourcesMethod: "方法と出典",
    evidence: "レポートを読む",
    love: "ユーザーが評価する点",
    miss: "ユーザーが物足りなく感じる点",
    countedOne:
      "1人のレポートです。評価には{{reportsNeeded}}件のレポートが必要です。",
    countedMany:
      "実体験のレポートは{{count}}件です。評価には{{reportsNeeded}}件のレポートが必要です。",
    reportsCount: "{{total}} 件のレポート",
    reportsCountOne: "{{total}} 件のレポート",
    twoRecent:
      "最近の利用者の体験談は2件だけで、評価に必要な件数に達しませんでした。",
    mobileReports: "{{total}}件のうち{{mobile}}件はiPhone・iPad版の感想です。",
    newerOnComputer:
      "iPhoneとiPadについての報告は以前のものです。新しい報告の多くは、パソコンやウェブでの利用についてです。",
    macLaunch:
      "否定的な報告は2件とも、Mac（macOS Sequoia）で起動できなかった人によるものです。",
    alternativeToSince2023: "AlternativeToの報告は2023年以降のものです。",
    ownVideo: "当社の動画に寄せられたコメントを数えたものです。",
    rustyFilesPlatforms:
      "92件の報告のうち35件はWindows利用者から、1件はWindowsとMacの両方でRustyFilesを使った人から寄せられました。残り56件はOSの記載がなく、Mac版の使い勝手はほとんどわかりません。",
    trackerVerdicts:
      "これらの報告の多くはプロジェクト自身の GitHub トラッカーから取ったもので、そこには主に問題を抱えた人が訪れます。全体の評価がないクラッシュ報告やバグ報告は数えていません。",
    trackerEarly:
      "これらの報告の多くはプロジェクト自身の GitHub トラッカーから取ったもので、そこには主に問題を抱えた人が訪れます。全体の評価がないクラッシュ報告やバグ報告は数えていません。いずれも初期バージョン（主に 0.1〜0.4）についての 2026年11月・12月の報告です。",
    noneFound: "評価のもとになる利用者の感想は見つかりませんでした。",
    designSearch:
      "Agent-Native チーム以外の利用者による最近の体験談は見つかりませんでした。",
    noReports: "このサンプルで集計したレポートはありません。",
    fewReports: "評価には {{reportsNeeded}} 件のレポートが必要です。",
  },
  demoVideo: {
    visualPlanningAria: "Agent-Native ビジュアルプランニングのデモ",
  },
  docBlocks: {
    blockLabel: "{{alias}} ブロック",
    unknownBlockType: "不明なブロックタイプ",
  },
  theme: {
    light: "ライト",
    dark: "ダーク",
    toggle: "テーマを切り替え",
    label: "テーマ: {{theme}}",
  },
  docs: {
    app: "アプリ",
    navigateAria: "ドキュメントを移動",
    pages: "ページ",
    onThisPage: "このページ",
    copyMarkdown: "ドキュメントをMarkdownとしてコピー",
    copiedMarkdown: "Markdownをコピーしました",
    copyMarkdownError: "Markdownをコピーできませんでした",
    previous: "前へ",
    next: "次へ",
    draftLabel: "ドラフト",
    draftDescription:
      "このページは作成中です。内容は公開前に不完全であったり変更される場合があります。",
    translationLabel: "機械翻訳",
    translationDescription:
      "このページは自動的に翻訳されたもので、内容が完全に正確でない場合があります。",
    translationViewOriginal: "英語の原文を見る",
  },
  search: {
    dialogLabel: "検索",
    placeholder: "検索…",
    empty: "アプリ、Mod、ドキュメントを検索",
    loading: "ドキュメントを検索中…",
    toggleChatSidebar: "チャットサイドバーを切り替え",
    loadError: "検索を読み込めませんでした。もう一度お試しください。",
    retry: "もう一度試す",
    noResults: "「{{query}}」の結果はありません",
    browseAllDocs: "すべてのドキュメントを見る",
    navigate: "移動",
    open: "開く",
    close: "閉じる",
  },
  agent: {
    emptyState: "Agent-Native について何でも聞いてください",
    suggestionGettingStarted: "Agent-Native はどう始めますか？",
    suggestionActions: "actions はどのように動きますか？",
    suggestionPolling: "ポーリング同期モデルを説明して",
    suggestionDeploy: "本番環境へデプロイするには？",
  },
  errors: {
    loadingLatest: "最新バージョンを読み込み中...",
    notFoundTitle: "ページが見つかりません",
    notFoundBody: "探しているページは存在しないか移動されました。",
    goHome: "ホームへ",
    refresh: "ページを再読み込み",
    readDocs: "ドキュメントを読む",
    genericTitle: "問題が発生しました",
    genericBody: "予期しないエラーが発生しました。",
    sendFeedback: "フィードバックを送信",
    feedbackPlaceholder:
      "この Docs エラーの直前に起きたことを説明してください。",
    openGitHubIssue: "GitHub issue を開く",
  },
  home: {
    hero: {
      titleLine1: "agentic apps のための",
      titleAccent: "framework",
      body: "アプリとエージェントのどちらかを選ぶ必要はありません。Agent-Native アプリはその両方です。",
      primaryCta: "app を試す",
      secondaryCta: "ドキュメントを読む",
    },
    code: {
      quickStartComment: "1 つのコマンドで app を作成",
      skillInstallComment:
        "すでに使っている coding agent に Agent-Native の計画機能を追加する",
      frameworkComment:
        "1 つの action が agent、UI、HTTP、MCP、A2A、CLI を動かします。",
      frameworkDescription: "ローカルの app-agent loop から hello を返します。",
    },
    actionSurface: {
      eyebrow: "後付けAIではなく、深くエージェント指向",
      title: "ひとつのアクションで全体のサーフェスを使える",
      body: "操作を一度だけ定義します。Agent-Native はそれを UI アクション、agent ツール、HTTP エンドポイント、MCP/A2A 面、CLI コマンド、権限チェック、監査証跡にします。",
      buildAction: "アクションを作る",
      benefits: {
        oneActionDefinition: {
          title: "ひとつのアクション定義",
          body: "UI、agent、HTTP、MCP、A2A、CLI が同じ操作を呼び出します。",
        },
        scopedByDefault: {
          title: "既定でスコープ付き",
          body: "Auth、共有、ガバナンス、監査ログが作業と一緒に適用されます。",
        },
        headedOrHeadless: {
          title: "Apps、automations、agents",
          body: "同じ operation を chat、UI、scheduled jobs、queues、external agents、scripts から実行できます。",
        },
        contextRichInput: {
          title: "文脈豊かな入力",
          body: "チャット、音声、skills、指示、UI 状態が同じループに残ります。",
        },
        openAgentProtocols: {
          title: "オープンな agent プロトコル",
          body: "A2A、MCP、MCP apps、外部 agents はフレームワークの基本要素です。",
        },
        observableByDesign: {
          title: "設計時点から観測可能",
          body: "Trace、eval、フィードバック、監査履歴により agent の作業を検査できます。",
        },
      },
    },
    modules: {
      pageEyebrow: "モジュール型フレームワーク",
      title: "agentic アプリ向けの組み込みモジュール",
      body: "本番で必要な部品のうち、agents がゼロから作るべきでないものを人が検証済みで用意しています。そのまま使い、ソースを確認し、必要ならモジュールを置き換えられます。",
      pageBody:
        "Agent-Native は、本番作業で agents が即興するべきでない部品を人が検証済みで提供します。そのまま使い、ソースを確認し、製品に合わせて置き換えられます。",
      viewAll: "すべてのモジュールを見る",
      browseApps: "モジュールで作られたアプリを見る",
      items: {
        autoStateSyncing: {
          title: "状態の自動同期",
          body: "Agent の変更が UI を更新し、UI 状態も別の橋なしで agent から見えるままになります。",
        },
        actions: {
          title: "アクション",
          body: "作業を一度定義し、UI、agent、HTTP、MCP、A2A、CLI から使えます。",
        },
        sqlStateOrm: {
          title: "PostgreSQL 状態と ORM",
          body: "永続的なアプリデータ、application state、マイグレーション、PostgreSQL/PGlite の schema。",
        },
        dbAdmin: {
          title: "データベース管理",
          body: "Agent が読める schema、クエリ面、マイグレーション、専用バックオフィス不要の管理ツール。",
        },
        authGovernance: {
          title: "認証とガバナンス",
          body: "ログイン、組織、マルチテナンシー、権限、承認、ポリシーフック。",
        },
        sharing: {
          title: "共有",
          body: "共有リンク、スコープ付きアクセス、公開または非公開リソース、コメント、レビュー面。",
        },
        realtimeCollaboration: {
          title: "リアルタイム共同編集",
          body: "複数ユーザー編集、ライブプレゼンス、楽観的 UI、サーバー側の調整。",
        },
        agentInteroperability: {
          title: "Agent 相互運用",
          body: "A2A、MCP、MCP apps、外部 agents、harness agents、アプリ間ハンドオフ。",
        },
        automationsQueues: {
          title: "自動化とキュー",
          body: "イベント起点の作業、スケジュールタスク、バックグラウンド実行、信頼できる mutations。",
        },
        agentUiSurface: {
          title: "Agent UI 面",
          body: "チャット、skills、指示、生成 UI、音声入力、agent から見えるコンテキスト。",
        },
        observability: {
          title: "観測可能性",
          body: "Trace、eval、フィードバック、実験、agents が行ったことを示す証拠。",
        },
        workspaces: {
          title: "ワークスペース",
          body: "Composable agentic apps が互いを発見し、A2A で連携します。",
        },
        sourceOwnership: {
          title: "ソース所有権",
          body: "Docs と source は agents が検査、所有、eject、patch、置換できる場所にあります。",
        },
        auditLogs: {
          title: "監査ログ",
          body: "人と agent の変更を、ユーザーがアクセスできるリソース範囲で永続的に記録します。",
        },
      },
    },
    framework: {
      title: "agent-native apps のための framework",
      body1:
        "Agent-Native は agentic applications を構築するためのオープンソース framework です。Chat から始め、共有 actions を定義し、同じ state を中心に UI、jobs、コラボレーションを追加できます。",
      body2:
        "ローカル PGlite またはホスト型 PostgreSQL、ホスティングプロバイダー、モデルスタック、app コードを使用できます。",
      cta: "framework ガイドを読む",
      primitives: {
        actions: {
          title: "アクション",
          description:
            "作業を一度だけ定義します。agent、UI、API、MCP、A2A から使えます。",
        },
        sharedState: {
          title: "共有状態",
          description:
            "PostgreSQL/PGlite-backed app state が、人、agents、sessions の同期を保ちます。",
        },
        agentRuntime: {
          title: "agent runtime",
          description:
            "app-agent loop、tools、skills、memory、jobs、observability が一緒に出荷されます。",
        },
        postgresSpecific: {
          title: "PostgreSQL 固有",
          description:
            "フレームワークの PostgreSQL schema ヘルパーを、ローカル PGlite または Nitro 互換ホスト上のホスト型 Postgres と組み合わせて使用できます。",
        },
      },
    },
    templates: {
      title: "Agent-Native app を試す",
      eyebrow: "動く app から始め、agent に進化させます。",
      cta: "apps を見る",
    },
    skills: {
      title: "skill で試す",
      body: "1 つのコマンドで、Claude Code、Codex、Cursor、Pi、OpenCode、VS Code にビジュアル計画と PR recaps を追加できます。",
      planBody:
        "コード変更の前に、図、ワイヤーフレーム、ファイルマップ、コメント付きのレビュー可能な plans を作成します。",
      recapBody:
        "PR や diff の形を reviewers が生の行を見る前に理解できる、ビジュアルな要約です。",
      cta: "Skills Guide を見る",
    },
    connected: {
      title: "agents と UI が完全に接続",
      body: "agent と UI は同じシステムの対等な存在です。すべての action は双方向に動作し、クリックしても依頼しても実行できます。",
      tabs: {
        agentSees: {
          title: "agent はすべてを見る",
          description:
            "アプリケーション内のあらゆる UI、データ、状態を読み取り、更新できます。",
        },
        uiTalks: {
          title: "UI が agent と会話する",
          description:
            "ボタン、フォーム、workflows は構造化コンテンツを agent に送り、skills、rules、instructions を含むすべてのガイド付きフローを agent 経由にします。",
        },
        agentUpdates: {
          title: "agent が自分のコードを更新する",
          description:
            "app 自体を変更して features や機能を変えられます。あなたの tools は時間とともに良くなります。",
        },
        everything: {
          title: "すべてが双方向に動作",
          description:
            "UI で利用できるすべての action は agent からも利用できます。クリックして実行することも、agent に依頼することもできます。",
        },
      },
    },
    comparison: {
      titleLine1: "アプリと agent のどちらかを選ぶ必要はありません。",
      titleAccent: "agent-native apps は両方です。",
      columns: {
        saas: "SaaS ツール",
        agents: "生の AI Agents",
        internal: "内部ツール",
        native: "Agent-Native App",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "カスタマイズ",
        ownership: "所有権",
      },
      cells: {
        polishedButRigid: "洗練されているが硬直的",
        none: "なし",
        mixedQuality: "品質がまちまち",
        fullUi: "完全な UI、カスタマイズしてすぐ使える",
        boltedOn: "後付け",
        powerful: "強力",
        shallowlyConnected: "浅く接続",
        agentFirst: "Agent-first、統合済み",
        cant: "できない",
        instructionsAndSkills: "instructions と skills",
        fullHighMaintenance: "完全だが保守負荷が高い",
        agentModifies: "Agent が app を変更",
        rented: "借り物",
        somewhatYours: "一部は自分のもの",
        youOwnCode: "コードはあなたのもの",
      },
    },
    quickStart: {
      title: "コマンドから始める",
      body: "1 つのコマンドで、actions、durable threads、PGlite を備えた chat-first ローカル app を作成します。ブラウザー UI がまだ不要な automation-first workflow の場合だけ `--headless` を使ってください。",
    },
    finalCta: {
      title: "agentic era のために作られたソフトウェア",
      body: "コマンドまたは durable action から始め、app-agent loop に通し、操作を書き直さずに UI、jobs、コラボレーションへ育てられます。オープンソース。Cloneable SaaS。あなたのものです。",
      primaryCta: "app を試す",
      secondaryCta: "ドキュメントを読む",
      githubCta: "GitHub で見る",
    },
    batteries: {
      titleLine1: "必要なものを内蔵、",
      titleLine2: "実戦で検証済み",
      body: "空のプロンプトや場当たり的なコードから始める代わりに、Agent-Native は実用的なソフトウェア構築に必要な実戦済みの部品とベストプラクティスをエージェントに提供します。",
      browseToolkits: "ツールキットを見る",
    },
    featureCloud: {
      notifications: "通知",
      recurringJobs: "定期ジョブ",
      actions: "アクション",
      agentTeams: "エージェントチーム",
      monorepos: "モノレポ",
      permissions: "権限",
      rbac: "RBAC",
      organizations: "組織",
      workspaceSecrets: "ワークスペースシークレット",
      docsSearch: "ドキュメント検索",
      sourceSearch: "ソース検索",
      contextAwareness: "コンテキスト認識",
      observability: "可観測性",
      realtimeSync: "リアルタイム同期",
      sqlState: "SQL 状態",
      multiTenancy: "マルチテナンシー",
      dataLoaders: "データローダー",
      liveQueries: "ライブクエリ",
      agentInstructions: "エージェントの指示",
      providerGrants: "プロバイダーの助成金",
      comments: "コメント",
      reviewLinks: "レビューリンク",
      privacyControls: "プライバシー管理",
      skills: "スキル",
      security: "セキュリティ",
      auditLogs: "監査ログ",
      workspaces: "ワークスペース",
      voiceInput: "音声入力",
      mcpApps: "MCP アプリ",
      generativeUi: "生成 UI",
      toolCalls: "ツール呼び出し",
      agentSidebar: "エージェントのサイドバー",
      sharedActions: "共有アクション",
      uiSurfaces: "UI 表面",
      i18n: "i18n",
      mcpAuth: "MCP 認証",
      battleTestedComponents: "実戦済みコンポーネント",
      mcpA2a: "MCP + A2A",
      externalAgents: "外部エージェント",
      a2aHandoffs: "A2A ハンドオフ",
      humanHandoff: "人間による引き継ぎ",
      agentContext: "エージェントのコンテキスト",
      durableResume: "永続的な再開",
      extensions: "拡張機能",
      sharingPrivacy: "共有とプライバシー",
      realTimeCollaboration: "リアルタイムのコラボレーション",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "MCP サーバー",
      scopedAccess: "限定されたアクセス",
      dbAdapters: "DBアダプター",
      auth: "認証",
      approvals: "承認",
      automations: "自動化",
      governance: "ガバナンス",
      jobs: "求人",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "バックグラウンドでの実行",
      rateLimits: "レート制限",
      queues: "キュー",
      cronSchedules: "Cron スケジュール",
      analytics: "分析",
      experiments: "実験",
      feedbackLoops: "フィードバックループ",
      fileUploads: "ファイルのアップロード",
      evals: "エヴァルス",
      templates: "アプリ",
      providerApis: "プロバイダー APIs",
      agentWebSurfaces: "エージェントの Web サーフェス",
      templateSkills: "アプリスキル",
      oneClickForks: "ワンクリックで app を作成",
      localFileMode: "ローカルファイルモード",
      memory: "記憶",
      webhooks: "Webhook",
      http: "HTTP",
      selfEditingCode: "自己編集コード",
      cli: "CLI",
      crossAppSso: "クロスアプリ SSO",
      schemaMigrations: "スキーマの移行",
      hostedDeploys: "ホスト型デプロイ",
      environmentSetup: "環境設定",
      oauthCallbacks: "OAuth コールバック",
      exports: "輸出",
      dashboards: "ダッシュボード",
    },
  },
  common: {
    copied: "コピーされました",
    copyFailed: "コピーできませんでした",
    copyCommand: "コマンドをコピー",
    copyCode: "コードをコピーする",
    tryIt: "試す",
    customizeIt: "カスタマイズ",
    editOnline: "オンラインで編集",
    runLocally: "ローカルで実行",
    viewDocs: "ドキュメントを見る",
    source: "ソース",
    readDocs: "ドキュメントを読む",
    signIn: "サインイン",
    tryTemplateFree: "{{name}}を無料で試す",
    designForFree: "無料でデザイン",
    recordForFree: "無料で録画",
    getStarted: "始める",
    freeAndOpenSource: "100%無料 • オープンソース",
    viewAllApps: "すべてのアプリを見る",
  },
  homepage: {
    apps: {
      title: "Agent-Native で作られたアプリ",
      compare: "Next.js、Remix、Astro と比較",
    },
    hero: {
      title: "一人ひとりに合わせて変わるアプリのためのフレームワーク",
      bodyLine1:
        "Mod を使えば、誰もがアプリのどの部分でも自分好みに変えられます。",
      bodyLine2: "好きな LLM を持ち込んで、どこにでもデプロイできます。",
      tryAnApp: "アプリを試す",
    },
    install: {
      copyCommand: "インストールコマンドをコピー",
    },
    mods: {
      title: "Mod で何でも自分好みに",
      body: "アプリのコードを共有すれば、誰でも見た目や配置を変えたり、あなたが思いつかなかった機能を追加したりできます。やりたいことを AI エージェントに伝えるか、ほかの人が作った Mod を追加するだけです。Mod はアプリのコードそのものを変えるので、どの部分でも変えられます。",
      link: "Mod の作り方",
      original: "元のカレンダーアプリ",
      versions: {
        family: "家族向けのカレンダー",
        freelancer: "フリーランス向けのカレンダー",
        day: "1 日ずつ見るカレンダー",
      },
    },
    actions: {
      title: "1 つの Action があらゆる面を動かす",
      bodyLine1: "defineAction() で機能を一度だけ定義します。",
      bodyLine2:
        "エージェント、UI、HTTP クライアント、連携先がすべて同じコードを呼び出します。",
      diagramAlt:
        "1 つの Action が UI、MCP、Agent チャット、A2A、HTTP API、CLI を動かす",
    },
    builtIn: {
      title: "エージェントに必要なものすべて",
      body: "UI、コンテキスト、データ、権限、インフラが、あらかじめ連携されています。",
      pillars: {
        screens: {
          title: "本格的なアプリ UI",
          body: "ユーザーに、閲覧・編集・レビューのための使い慣れた画面を提供します。",
        },
        agentChat: {
          title: "組み込みの agent チャット",
          body: "同じ UI で、作業を任せたり質問したり結果を確認したりできます。",
        },
        sharedState: {
          title: "共有アプリケーション状態",
          body: "agent はユーザーが表示、選択、編集している内容を把握します。",
        },
        sharedSql: {
          title: "共有 PostgreSQL データ",
          body: "ユーザーと agent は同じ信頼できるデータソースを読み書きします。",
        },
        skillsMemory: {
          title: "Skills と memory",
          body: "agent に再利用可能な専門知識と永続的なコンテキストを与えます。",
        },
        automations: {
          title: "自動化",
          body: "スケジュールやイベントに応じて agent の作業を自動実行します。",
        },
        agentTeams: {
          title: "Agent チーム",
          body: "同じワークスペース内、または接続された agent 間で専門の agent に作業を任せられます。",
        },
        auth: {
          title: "認証と組織",
          body: "サインイン、ユーザーアカウント、組織メンバーシップが組み込まれています。",
        },
        sharing: {
          title: "共有と権限",
          body: "共有したものを誰が閲覧、コメント、編集、管理できるかを制御します。",
        },
      },
    },
    stack: {
      title: "独自のスタックを持ち込む",
      body: "Agent-Native はオープンソースの TypeScript です。モデル、PostgreSQL データベース、ホスティングを選び、アプリケーションコードを自分のリポジトリに保持できます。",
      integrations: "すべての連携を見る",
    },
    showcase: {
      scrollLeft: "アプリを左へスクロール",
      scrollRight: "アプリを右へスクロール",
    },
    bottomCta: {
      title: "最初のアプリを作る",
      body: "エージェントと UI は同じ機能を共有します。好きな LLM を持ち込み、どこにでもデプロイできます。",
    },
    footer: {
      tagline: "一人ひとりに合わせて変わるアプリ。",
      framework: "フレームワーク",
      resources: "リソース",
      community: "コミュニティ",
      company: "会社",
      overview: "概要",
      docs: "ドキュメント",
      download: "ダウンロード",
      apps: "アプリ",
      privacyPolicy: "プライバシーポリシー",
      saasTerms: "SaaS 利用規約",
      legalResources: "法務リソース",
    },
  },
  gettingStarted: {
    tabs: {
      label: "構築方法を選択",
      local: "ローカルで構築",
      localDescription: "CLIを使って自分のマシンで構築します。",
      cloud: "クラウドで構築",
      cloudDescription: "Builder.ioを使ってブラウザで構築します。",
    },
    cloud: {
      intro:
        "何もインストールせずに同じアプリを構築できます。作りたいものを説明すると、Builderがホストするワークスペースでエージェントがコードを書いて実行します。",
      stepOneTitle: "Builderアカウントを作成",
      stepOneBody:
        "Builderアカウントを使ってブラウザで構築します。APIキーを用意せず、無料で始められます。",
      stepTwoTitle: "プロンプトを入力",
      stepTwoBody:
        "作りたいものを自然な言葉で説明すると、エージェントが作成します。",
      stepThreeTitle: "デプロイ",
      stepThreeBody:
        "準備ができたら、Builderでエージェントとその UI をワンクリックでデプロイします。",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "メール",
        description: "いつもの Gmail でメールを読んで返信できます。",
      },
      calendar: {
        name: "カレンダー",
        description: "お使いの Google カレンダーと同期できます。",
      },
      content: {
        name: "ドキュメント",
        description: "Notion ワークスペースのページを同期できます。",
      },
      "team-chat": {
        name: "チームチャット",
        description: "チームの Slack ワークスペースに接続できます。",
      },
      design: {
        name: "デザイン",
        description: "アイデアを操作できるプロトタイプにできます。",
      },
      clips: {
        name: "クリップ",
        description: "画面を録画して手順を共有できます。",
      },
    },
    title: "あなたが所有するオープンソースのエージェントネイティブ アプリ",
    eyebrow: "動く app から始め、agent に進化させます。",
    body: "すべてをカスタマイズできます。",
    firstPartyTitle: "Agent-Native が作成",
    downloadDesktopApp: "デスクトップアプリをダウンロード",
    legacyApps: "旧アプリ",
    community:
      "空のアプリから始めたい場合は、フレームワークガイドでゼロから始められます。",
    createYourOwn: "ゼロから始める",
    communityTitle: "コミュニティアプリ",
    communityDescription:
      "作者が管理するアプリを見つけましょう。ホスト版があれば試用でき、ソースコードを確認して自分でカスタマイズできます。",
    submitCommunityTemplate: "アプリを送信",
    communityEmpty:
      "コミュニティ掲載を受け付けています。目的を絞った Agent-Native アプリを公開し、カタログに申請してください。",
    publishGuide: "公開ガイドを読む",
    communityTrust:
      "コミュニティアプリは第三者のコードです。実行前にソースコード、ライセンス、依存関係、インストールスクリプトを確認してください。",
    copyCommunityInstallCommand: "インストールコマンドをコピー",
    viewRepository: "リポジトリを見る",
    tryCommunityDemo: "デモを試す",
    customizeDescription: "このアプリを出発点として使えます。",
    customizeOnline: "オンライン",
    customizeOnlineBadge: "ウェイトリストに登録",
    customizeLocally: "ローカル",
    newerAppNote:
      "デスクトップアプリでは、このテンプレートとは別の新しいバージョンの {{name}} が開きます。",
    communityNew: "新着",
    communityComingSoon: "近日公開",
    communityGithubStars: "GitHub スター {{count}}",
    tryCommunityApp: "アプリを試す",
    viewCommunitySource: "ソースコードを見る",
    communityEyebrow: "コミュニティアプリ",
    communityScreenshots: "スクリーンショット",
    previousScreenshot: "前のスクリーンショット",
    nextScreenshot: "次のスクリーンショット",
    communityNoScreenshots: "審査後、ここにスクリーンショットが表示されます。",
    communityScreenshotAlt: "{{name}} のスクリーンショット {{index}}",
    communityNoHostedVersion:
      "ホスト版は近日公開予定です。ソースコードのリンクから開発状況を確認できます。",
    communitySubmissionTitle: "コミュニティアプリを共有",
    communitySubmissionDescription:
      "アプリの場所と機能を教えてください。掲載前に内容を確認します。",
    communitySubmissionName: "アプリ名",
    communitySubmissionNamePlaceholder: "カスタマーサポートハブ",
    communitySubmissionUrl: "アプリ URL",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "説明",
    communitySubmissionDescriptionPlaceholder:
      "アプリの機能と対象ユーザーを教えてください。",
    communitySubmissionRepository: "GitHub リポジトリ（任意）",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "スクリーンショット（任意）",
    communitySubmissionScreenshotsPlaceholder: "最大5枚の画像をここにドロップ",
    communitySubmissionScreenshotDropHint: "PNG、JPG、WebP。各1.5 MBまで。",
    communitySubmissionScreenshotSlot: "スクリーンショット {{index}}",
    communitySubmissionScreenshotsAdd: "スクリーンショットを追加",
    communitySubmissionScreenshotsCount: "{{count}} / 5 枚を選択",
    communitySubmissionScreenshotRemove: "スクリーンショット{{index}}を削除",
    communitySubmissionSubmit: "アプリを送信",
    communitySubmissionReady:
      "ありがとうございます。公開前にアプリを確認します。",
    communitySubmissionNameError: "アプリ名を入力してください。",
    communitySubmissionDescriptionError: "短い説明を追加してください。",
    communitySubmissionUrlError:
      "example.com のような有効なアプリリンクを入力してください。",
    communitySubmissionRepositoryError:
      "GitHub リポジトリのリンクを入力してください。",
    communitySubmissionScreenshotsError:
      "PNG、JPG、WebP 画像を使用してください。各 1.5 MB まで、最大 5 枚です。",
    communitySubmissionSubmitError:
      "現在送信できません。強調表示された項目を確認して、もう一度お試しください。",
    communitySubmissionSubmitting: "送信中…",
  },
  buildFromScratch: {
    title: "ゼロから構築",
    description:
      "フレームワークガイドから始めるか、Builder.io のクラウドコーディングエージェントでオンライン構築できます。",
    readDocs: "ドキュメントを読む",
    buildOnline: "オンラインで構築",
    popoverTitle: "ブラウザで構築",
    popoverBody:
      "Builder.io を使って、クラウドで agent-native アプリをすばやく生成できます。",
    waitlistBody:
      "Builder.io はクラウドで agent-native アプリを起動してカスタマイズできます。actions、認証、SQL 状態、エージェントチャット込みです。早期アクセスの待機リストに参加してください。",
    emailLabel: "メール",
    emailPlaceholder: "you@company.com",
    joinWaitlist: "待機リストに参加",
    joining: "参加中…",
    joined:
      "待機リストに登録されました。オンライン構築アクセスが開いたらメールでお知らせします。",
    invalidEmail: "有効なメールアドレスを入力してください。",
    submitError: "待機リストに参加できませんでした。もう一度お試しください。",
    waitlistUnavailable:
      "この環境ではまだ待機リストに登録できません。代わりにホストされたドキュメントサイトをお試しください。",
    launchBuilder: "Builderを起動",
    newAppPrompt: "新しい Agent-Native アプリを作成してください。",
    customizeTemplatePrompt:
      "Agent-Native の {{template}} テンプレートを、私の作業に合うようにカスタマイズしてください。",
  },
  templateCard: {
    pasteIntoTerminal: "端末に貼り付けます。",
    newToCli: "CLI は初めてですか?",
    screenshotAlt: "{{name}} アプリのスクリーンショット",
  },
  templateDetail: {
    allTemplates: "すべてのアプリ",
    notFoundMetaTitle: "アプリが見つかりません — Agent-Native",
    notFoundTitle: "アプリが見つかりません",
    notFoundBody: "アプリ カタログを参照して、利用可能なアプリを見つけます。",
    badge: "Agent-Native {{name}}",
    title: "{{name}} アプリ",
  },
  templates: {
    clips: {
      replaces: "Loom、Granola、Wisprflow を置き換えまたは拡張",
      description:
        "画面、会議、音声メモを記録し、エージェントが内容を理解して次のアクションを実行できるようにします。",
    },
    plan: {
      replaces:
        "Codex、Claude Code、コーディングエージェント向けのビジュアル計画モード",
      description:
        "ビジュアル計画を app-backed skill としてインストールします。コーディングエージェントは図、ワイヤーフレーム、プロトタイプ、注釈、コメント、共有レビューリンク付きの構造化プランを開けます。",
    },
    design: {
      replaces: "Agent-Native Design スタジオ",
      description:
        "プロンプトをデザインシステムに沿ったインタラクティブなデザインに変え、エージェントがフィードバックで各画面を磨き上げます。",
    },
    content: {
      replaces: "MDX、Notion、Google Docs の Obsidian を置換または拡張します。",
      description:
        "ドキュメントを扱いながら、エージェントがあなたの文体で下書きし、インタラクティブなコンテンツを作成してサイトに公開します。",
    },
    slides: {
      replaces: "Google Slides、Pitch を置換または拡張します",
      description:
        "プロンプトや既存のスライドからブランドに沿った編集可能なプレゼンテーションを作成し、エージェントが作成、編集、改善します。",
    },
    analytics: {
      replaces: "Amplitude と FullStory のオープンソース代替品",
      description:
        "データを接続し、エージェントが自然な言葉で質問に答え、結果をグラフやダッシュボードにまとめます。",
    },
    mail: {
      replaces: "Superhuman、Gmail を置換または拡張します",
      description:
        "キーボード中心の受信トレイで、エージェントがメールの優先順位付け、返信の下書き、スレッドの要約、フォローアップを行います。",
    },
    forms: {
      replaces: "Typeform、Google Forms を置換または拡張します",
      description:
        "エージェントネイティブのフォームビルダー。プロンプトからフォームを生成し、フィールドを視覚的または会話的に編集し、送信内容を Slack、Discord、Google Sheets、または Webhook に送信します。",
    },
    assets: {
      replaces:
        "DAMs、ブランド資産ライブラリ、および AI メディア ジェネレーターを置き換えまたは拡張します",
      description:
        "ブランドガイドライン、画像、動画の共有ライブラリをエージェントに提供し、アプリでブランドに沿ったメディアを作成、選択できるようにします。",
    },
    calendar: {
      replaces: "Google Calendar、Calendly を置換または拡張します",
      description:
        "複数の Google カレンダーをまとめ、エージェントが空き時間を探し、予定を作成または変更し、予約を管理します。",
    },
    dispatch: {
      replaces: "エージェントネイティブアプリのミッションコントロール",
      description:
        "スタック内のすべてのエージェントのメッセージングと管理を一元化します。 Slack、Telegram、または Web からエージェントに話しかけます。 A2A を介してジョブをルーティングし、メモリを保持し、アクションを承認し、アプリ間で委任します。",
    },
    chat: {
      replaces: "独自のエージェント用の最小限の ChatGPT スタイルのアプリ",
      description:
        "Chat - 耐久性のあるスレッド、標準のサイドバー、アクション、認証、ライブ同期、および画面を追加したり独自のエージェント バックエンドをプラグインしたりするためのクリーン パスを備えた最初のアプリ スキャフォールド。",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "よくある質問",
      title: "よくあるご質問にお答えします",
    },
    analytics: {
      s001: "Analytics テンプレートのスクリーンショット",
      s002: "データコネクタ",
      s003: "グラフの種類",
      s004: "クエリエクスプローラー",
      s005: "自然言語",
      s006: "すべてのテンプレート",
      s007Primary: "Amplitude と FullStory の",
      s007Secondary: "オープンソース代替品",
      s008: "任意のデータ ソースに接続し、任意のグラフのプロンプトを表示し、再利用可能なダッシュボードを構築します。AI エージェントが SQL を書き込みます。",
      s009: "試す",
      s010: "できること",
      s011: "分析スタックを置き換えるために必要なものがすべて揃っています。",
      s012: "自然言語クエリ",
      s013: "わかりやすい英語で質問してください。エージェントは SQL を書き込み、チャートを構築します。",
      s014: "再利用可能なダッシュボード",
      s015: "日付コントロール、サブビュー、サイズ変更可能なパネルを備えた永続的なダッシュボード。",
      s016: "履歴、行数、共有可能な URL を使用して BigQuery に直接アクセスします。",
      s017: "自己改善",
      s018: "エージェントはアプリ自体を変更します。新しいグラフの種類が必要ですか?ちょっと聞いてください。",
      s019: "すべてを接続する",
      s020: "一般的なサービス用の複数の内蔵コネクタ。エージェントは要求に応じて新しいものを書き込みます。",
      s021: "CRM と収益",
      s022: "エンジニアリング",
      s023: "GitHub、Jira、Sentry — PR、チケット、スプリント、エラー追跡。",
      s024: "インフラストラクチャー",
      s025: "コミュニケーション",
      s026: "コンテンツ & SEO",
      s027: "コミュニティ",
      s028: "生きたデータ辞書",
      s029: "クエリ テンプレート、結合パターン、既知の問題点、および更新頻度を含むメトリクスの定義。コミュニティ主導の検証により Notion から同期されます。",
      s030: "すべてのメトリクスのクエリ テンプレートと出力例",
      s031: "レビュー担当者の承認による信頼のスコアリングと検証",
      s032: "AI を活用した指標の提案と検出",
      s033: "データラグ、依存関係、有効な日付範囲の文書化",
      s034: "週間アクティブ ユーザー数",
      s035: "毎日",
      s036: "約 2 時間",
      s037: "社内 @company メールを除く",
      s038: "検証済み ✓",
      s039: "比較してみると",
      s040: "ダッシュボード UI",
      s041: "はい、硬いです",
      s042: "No",
      s043: "はい、完全にカスタマイズ可能です",
      s044: "限定",
      s045: "はい、一時的です",
      s046: "はい、永続的なチャートです",
      s047: "内蔵SDKs",
      s048: "手動アップロード",
      s049: "複数のソース + カスタム",
      s050: "データディクショナリ",
      s051: "基本",
      s052: "コンテキストを含む完全なメトリクス",
      s053: "カスタマイズ",
      s054: "構成のみ",
      s055: "プロンプトのみ",
      s056: "完全なソースコード",
      s057: "価格設定",
      s058: "座席ごと、イベントごと",
      s059: "定期購入",
      s060: "無料＆オープンソース",
      s061: "数分で始められます",
      s062: "テンプレートから始め、データを接続し、ダッシュボードの構築を開始します。",
      s063: "ドキュメントを読む",
      s064: "すべてのテンプレートを表示",
      heroEyebrow: "Analytics",
      heroTitle:
        "質問してください。チャート、クエリ、コンテキストを取得します。",
      heroDescription:
        "倉庫、製品、収益のデータを統合します。エージェントはメトリック定義をチェックし、SQL を作成し、その回答を再利用可能なダッシュボードに変換します。",
      heroCta: "データを探索",
      useCasesHeading: "メトリックからセッションまでのシグナルを追跡する",
      useCasesBody:
        "各結果の横に推論を置いてから、グラフをダッシュボードまたはセッション調査に持ち込んでください。",
      useCase1Title: "アクティベーションの変更について説明する",
      useCase1Body:
        "会話の中でコホートとチャネルを比較します。エージェントは文書化されたメトリック定義を使用し、クエリを作成し、変更の背後にある証拠を示します。",
      useCase2Title: "生活できる収益の見直しを構築する",
      useCase2Body:
        "エージェントに、請求、CRM、または倉庫の指標をダッシュボードに組み合わせるように依頼します。フィルターとパネルは次回のレビューまで保持されます。",
      useCase3Title: "実際のセッションまでメトリクスをトレースする",
      useCase3Body:
        "スパイクまたはエラーからその後のセッションに移行します。コンソールとネットワークのアクティビティを検査し、一時的な診断コンテキストをエージェントと共有します。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "クエリ、可視化、探索に必要なすべて",
      feature1Title: "接続されたデータ全体で質問する",
      feature1Body:
        "倉庫、製品、収益源全体にわたって質問してください。エージェントは回答をグラフに変換し、詳細なフォローアップをサポートします。",
      feature2Title: "エージェントが編集できるダッシュボード",
      feature2Body:
        "エージェントにパネル、フィルタ、およびブレークダウンを追加または再形成してもらいます。変更は、チームが共有できる再利用可能なダッシュボードに保存されます。",
      feature3Title: "SQL とメトリックのコンテキストを表示",
      feature3Body:
        "結果の背後にあるクエリと、結果を書き込むために使用されたメトリック定義を検査します。より詳細な制御が必要な場合は、SQL を調整します。",
      feature4Title: "データソース用の 1 つのワークスペース",
      feature4Body:
        "BigQuery、GA4、製品分析、HubSpot、Stripe に接続し、同じアプリから許可されたデータを探索します。",
      feature5Title: "エージェントが従う定義",
      feature5Body:
        "メトリック ルール、結合、例、既知の注意事項を文書化します。 Analytics は、エージェントがクエリを作成するときにそのコンテキストをエージェントに提供します。",
      feature6Title: "診断付きセッションリプレイ",
      feature6Body:
        "コンソールおよびネットワーク イベントを表示しながら、エラーから記録にジャンプします。エージェントによる調査のために一時的な診断リンクを共有します。",
      finalCtaHeading: "データについての質問から始めましょう",
      finalCtaBody:
        "ソースを接続して、AIエージェントに最初のチャートを頼みましょう。",
      finalCtaButton: "データを探索",
      faq: {
        question1: "Agent-Native Analyticsとは何ですか？",
        answer1:
          "Agent-Native Analyticsは無料でオープンソースのAI分析ツールです。接続されたデータについてAIエージェントに質問し、クエリを調べ、再利用可能なダッシュボードを作成できます。セッションリプレイ、エラー追跡、稼働監視も含まれています。",
        question2: "Analyticsを使うのにSQLの知識は必要ですか？",
        answer2:
          "自然な言葉で質問し、AIエージェントにクエリを書かせることができます。BigQueryの場合、Explorerでテーブル、指標、フィルターを選択してチャートを作成することもできます。確認用にSQLは常に利用でき、データに詳しい人がソースの接続や指標の定義を手伝う必要がある場合もあります。",
        question3: "どのデータソースを接続できますか？",
        answer3:
          "対応ソースには、BigQuery、Google Analytics 4、Amplitude、Mixpanel、PostHog、HubSpot、Stripeが含まれます。各ソースには適切な認証情報、またはAnalyticsに付与された共有ワークスペース接続が必要です。得られる回答は、接続するデータと権限によって異なります。",
        question4: "自分たちの指標定義を使えますか？",
        answer4:
          "はい。データディクショナリを使って、定義、テーブルと列の名前、クエリ例、社内アカウントの除外などの例外をドキュメント化できます。AIエージェントはクエリを書く際にそれらの定義を利用できます。ビジネス指標を確認する際は、SQLと結果を確認してください。",
        question5:
          "ダッシュボードを共有したり、レポートをスケジュールしたりできますか？",
        answer5:
          "はい。閲覧者、編集者、管理者のアクセス権でチームメンバーや組織とダッシュボードを共有できます。現在のダッシュボードの結果をメールレポートとしてスケジュールしたり、追跡したい条件のアラートを設定したりすることもできます。",
      },
    },
    calendar: {
      s001: "Calendar テンプレートのスクリーンショット",
      heroEyebrow: "Calendar",
      heroTitle:
        "エージェントと時間を見つけて会議を予約し、その日の予定を調整します",
      heroDescription:
        "カレンダーは、Google カレンダーと空き状況ルールを統合して、エージェントが共有の空き状況を見つけたり、予約を準備したり、イベントの更新を支援したりできるようにします。",
      heroCta: "スケジュールを開始",
      useCasesHeading: "スケジュールの詳細はエージェントに任せましょう",
      useCasesBody:
        "カレンダー全体で実際の空き状況を確認し、会議を作成または移動する前に明確な提案を確認します。",
      useCase1Title: "予約リンクを準備済みの会議に変える",
      useCase1Body:
        "労働時間、通知、バッファーを考慮した時間のみを提供します。必要な詳細を収集し、ゲストが予約するときにビデオリンクを追加します。",
      useCase2Title: "誰でも作れるスロットを探す",
      useCase2Body:
        "エージェントに、出席者の空き時間と予定表のオーバーレイを比較するよう依頼します。共有開始とチェックしたカレンダーを返します。",
      useCase3Title: "スレッドを失わずにスケジュールを変更する",
      useCase3Body:
        "後で時間をリクエストし、エージェントにゲストを確認させ、会議の詳細を保存し、レビュー用に更新された招待状を準備させます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "スケジュール、予約、変更に必要なすべて",
      feature1Title: "自然言語によるスケジューリング",
      feature1Body:
        "エージェントに空き状況を確認し、時間を提案し、ゲストと会議の詳細を含むイベントを作成または移動するように依頼します。",
      feature2Title: "アカウント間での可用性",
      feature2Body:
        "接続されている Google カレンダーをまとめて表示し、読み取り専用フィードをスケジュール コンテキストとして含めます。",
      feature3Title: "インテーク付きの予約ページ",
      feature3Body:
        "さまざまな会議タイプのリンクを作成し、期間と予約に関する質問を設定し、ゲストが利用可能なスロットを選択できるようにします。",
      feature4Title: "すべてのスロットを形作るルール",
      feature4Body:
        "勤務時間、バッファー、通知、タイムゾーン、予約期間を設定して、提案された公開時刻がスケジュールに適合するようにします。",
      feature5Title: "実際のマルチホストチェック",
      feature5Body:
        "時間を指定する前に、必要な共同ホストを追加し、空き状況を確認してください。カレンダーは、構成時に共有の勤務時間オーバーレイも考慮します。",
      feature6Title: "エージェントが管理する会議のフォロースルー",
      feature6Body:
        "エージェントがイベントの変更や招待状の更新を準備する間、Google Meet または Zoom の詳細を添付したままにしておきます。",
      finalCtaHeading: "次のミーティングをカレンダーに登録しましょう",
      finalCtaBody:
        "AIエージェントで時間を見つけるか、予約リンクを送りましょう。",
      finalCtaButton: "スケジュールを開始",
      s002: "Calendar ビュー",
      s003: "エージェントのアクション",
      s004: "予約リンクのタイプ",
      s005: "すべてのテンプレート",
      s006Primary: "オープンソースの",
      s006Secondary: "Google Calendar および Calendly の代替案",
      s007: "マルチアカウント Google Calendar 同期、設定可能な空き状況、およびカスタマイズ可能な Calendly スタイルの予約リンク - ユーザーに代わってスケジュールを設定する AI エージェントを使用します。",
      s008: "試す",
      s009: "サインインでは基本的な Google ID のみが使用されますが、Calendar 同期の接続にはカレンダーへのアクセスが要求されます。一部のワークスペース管理者は、ホストされたデモに対して承認を必要とする場合があります。ローカルで実行して、独自の Google OAuth クライアントを使用します。",
      s010: "できること",
      s011: "カレンダーとスケジュール スタックを置き換えるのに必要なものがすべて揃っています。",
      s012: "複数の Calendar ビュー",
      s013: "ドラッグ アンド ドロップ イベント管理による月、週、日のビュー。",
      s014: "自然言語のスケジューリング",
      s015: "スロットを見つけるか、イベントを作成するか、スケジュールを変更するかをエージェントに指示します。残りはエージェントが処理します。",
      s016: "カスタマイズ可能な予約リンク",
      s017: "期間と空き状況が異なる複数の Calendly スタイルの予約ページを作成します。訪問者は機能するスロットを選択します。",
      s018: "自己改善",
      s019: "エージェントはアプリ自体を変更します。新しいビューや予約フローが必要ですか?ちょっと聞いてください。",
      s020: "OAuth 2.0 経由で複数の Google アカウントを接続します。すべてのカレンダーからイベントを取得し、Google に同期するイベントを作成します。",
      s021: "自動トークン更新を備えたマルチアカウント OAuth 2.0",
      s022: "プルベースの同期 - Webhook は必要ありません",
      s023: "Google でのイベントの作成、更新、削除",
      s024: "誰でもあなたと時間を予約できる、カスタマイズ可能な予約リンクを作成します。予約タイプごとに可用性を設定できます。",
      s025: "日付ピッカー + タイムスロットの選択",
      s026: "あなたの空き状況と既存のイベントを尊重します",
      s027: "訪問者情報の取得 + 確認",
      s028: "エージェントによるスケジューリング",
      s029: "エージェントはスクリプトを実行して、カレンダーの同期、イベントの作成、空き状況の確認、予約の管理を行います。すべて自然言語を通じて。",
      s030: "「今月の Google Calendar を同期してください」",
      s031: "「来週の火曜日にチームミーティングのために 30 分の枠を見つけてください」",
      s032: "「平日の午前 9 時に定期的なスタンドアップを作成する」",
      s033: "「来週の空き状況を教えてください」",
      s034: "比較してみると",
      s035: "カレンダー UI",
      s036: "フル、リジッド",
      s037: "最小限",
      s038: "完全かつ完全にカスタマイズ可能",
      s039: "AI スケジュール",
      s040: "自然言語、完全な制御",
      s041: "予約ページ",
      s042: "予約枠",
      s043: "はい、限られたブランド",
      s044: "完全にカスタマイズ可能な独自ドメイン",
      s045: "カスタマイズ",
      s046: "設定のみ",
      s047: "ブランドのみ",
      s048: "完全なソースコード",
      s049: "価格設定",
      s050: "無料 / ワークスペース",
      s051: "1 ユーザーあたり月額 $10+",
      s052: "無料＆オープンソース",
      s053: "数分で始められます",
      s054: "テンプレートから始め、Google Calendar に接続し、AI でスケジュールを開始します。",
      s055: "ドキュメントを読む",
      s056: "すべてのテンプレートを表示",
      s057: "ホスト版デモの注意",
      s058: "双方向同期",
      faq: {
        question1: "Agent-Native Calendar とは何ですか？",
        answer1:
          "Agent-Native Calendar テンプレートは無料のオープンソースです。Google Calendar と連携する AI スケジューリングアシスタントです。AI エージェントで予定を管理したり空き時間を探したりできるほか、予約リンクを共有して他の人に予約してもらうこともできます。",
        question2: "どのカレンダーを接続できますか？",
        answer2:
          "複数の Google アカウントを接続して、それぞれの予定をまとめて表示できます。新規・更新された予定は、選択したアカウントのメインカレンダーに書き込まれます。読み取り専用の ICS や webcal フィードを表示することもできますが、これらは Outlook や Apple カレンダーとの双方向連携ではありません。共有された Google カレンダーは表示のみです。",
        question3: "AI エージェントは私のカレンダーで何ができますか？",
        answer3:
          "AI エージェントは予定を確認し、空いている時間を見つけ、予定の作成や変更ができます。時間を探すよう依頼すると、あなたの空き状況ルールと既存の予定に加え、アクセス可能な場合は指定した参加者の空き/予定ありの情報も確認します。予約が確定する前に、提案された時間をあなたが選びます。",
        question4: "私に会うための予約に相手のアカウントは必要ですか？",
        answer4:
          "いいえ。公開の予約リンクを持つ人は誰でも、サインインせずに空いている時間を選び、予約に関する質問に答えられます。予約後は、予定の変更やキャンセルができる非公開のリンクが送られます。",
        question5: "予約リンクで複数のホストの空き状況を確認できますか？",
        answer5:
          "はい。必須の共同ホストを追加すると、Calendar は時間を提示する前に共同ホストの空き/予定ありの情報を確認します。各共同ホストが設定した勤務時間も考慮するには、あなたとその共同ホストが互いのカレンダーをオーバーレイとして追加する必要があります。この相互共有がない場合、Calendar は空き/予定ありの情報のみを確認します。",
      },
    },
    assets: {
      faq: {
        question1: "Agent-Native Assetsとは何ですか？",
        answer1:
          "Agent-Native Assetsは、AIによる画像・動画生成機能を備えた無料でオープンソースのブランドアセットライブラリです。既存のメディアを整理し、ブランドリファレンスを与えて、AIエージェントと一緒に複数のプロジェクトでアセットを生成、編集、再利用できます。",
        question2: "Assetsは私のブランドガイドラインをどのように使いますか？",
        answer2:
          "ロゴ、参考画像、カラー、スタイルメモをブランドキットに追加します。再利用可能なテンプレートは特定のコンテンツ種別向けの指示を提供します。AIエージェントはそのコンテキストを使って生成を導き、保存前に結果を確認・調整できます。",
        question3: "既存の画像や動画をアップロードして整理できますか？",
        answer3:
          "はい。既存のメディアをアップロードするか、URLからアセットをインポートし、生成したコンテンツと一緒にライブラリとフォルダで整理できます。ライブラリの閲覧や検索、アセットを参照として再利用、他のプロジェクト用にエクスポートすることもできます。",
        question4: "AIエージェントは他のアプリからAssetsを利用できますか？",
        answer4:
          "はい。対応エージェントをAssetsのMCP連携経由で接続すれば、チャットからメディアの検索、生成、選択ができます。Agent-Nativeアプリもアセットをリクエストしたり、ピッカーを埋め込んだりできます。利用できる体験は、ホストアプリとAssetsとの連携内容によって異なります。",
        question5: "Assetsは生成画像に実際のロゴを使えますか？",
        answer5:
          "はい。ブランドキットで正規のロゴを設定し、生成時にロゴコンポジットを有効にします。Assetsは生成後に元のロゴを画像に配置するため、画像モデルがロゴを描き直すことはありません。使用前に配置と周囲の画像を確認してください。",
      },
      s001: "Assets アプリのスクリーンショット",
      imageCredits: "画像のクレジット",
      heroEyebrow: "Assets",
      heroTitle: "会話の中でブランドイメージを生成する",
      heroDescription:
        "必要なものを説明し、エージェントにブランド キットまたはリファレンスを渡し、会話中に生成されたバリエーションを比較します。",
      heroCta: "画像を生成",
      useCasesHeading: "Assetsでできること",
      useCasesBody:
        "キャンペーン用の画像を作成したり、既存のビジュアルを新しいプロジェクト向けに調整したり、チームとAIエージェントで共有ブランドライブラリを持てます。",
      useCase1Title: "キャンペーンビジュアルを作成する",
      useCase1Body:
        "ブランドリファレンスを使って、ブログ画像、ソーシャル用グラフィック、ローンチビジュアルをAIエージェントに依頼しましょう。複数の候補を比較し、選んだものを仕上げられます。",
      useCase2Title: "画像を新しいプロジェクト向けに調整する",
      useCase2Body:
        "既存の画像をAIエージェントに渡し、背景を変える、見出し用のスペースを空けるなど、必要な変更を伝えましょう。",
      useCase3Title: "業務全体でブランドアセットを共有する",
      useCase3Body:
        "ロゴ、製品画像、ブランドリファレンスをまとめて管理すれば、チームメンバーや接続されたAIエージェントがプレゼンテーション、Webサイト、その他のプロジェクト用にメディアを見つけられます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "生成、調整、再利用に必要なすべて",
      feature1Title: "ブランドアセットライブラリ",
      feature1Body:
        "アップロードしたメディアや生成したメディアをライブラリとフォルダで整理できます。ロゴ、参考画像、スタイルメモを追加し、AIエージェントに使わせられます。",
      feature2Title: "AIによる画像・動画生成",
      feature2Body:
        "必要なメディアを説明し、ブランドリファレンスを選びましょう。画像の候補や短い動画を生成し、保存前に結果を確認できます。",
      feature3Title: "画像編集",
      feature3Body:
        "AIエージェントに画像の編集やスタイル変更を依頼しましょう。既存のアセットを参照として使い、フィードバックを通じて仕上げていけます。",
      feature4Title: "再利用可能なテンプレート",
      feature4Body:
        "ブログのカバー画像やソーシャル用グラフィックなど、繰り返し発生する作業向けに生成指示を保存できます。テンプレートをブランドキットに関連付ければ、そのリファレンスを再利用できます。",
      feature5Title: "オリジナルロゴの配置",
      feature5Body:
        "ブランドキットのロゴを設定し、生成した画像に追加できます。ロゴコンポジットは新しく生成する代わりに、元のファイルをそのまま配置します。",
      feature6Title: "エージェントアクセス",
      feature6Body:
        "AIエージェントを接続すれば、ライブラリの検索、メディアの生成、チャットからのアセット選択ができます。対応アプリはアセットピッカーを埋め込むこともできます。",
      finalCtaHeading: "次のブランドアセットを作成しましょう",
      finalCtaBody:
        "リファレンスを選んで、必要なものをAIエージェントに伝えましょう。",
      finalCtaButton: "画像を生成",
    },
    clips: {
      s001: "Clips テンプレートのスクリーンショット",
      heroEyebrow: "Clips",
      heroTitle: "AIエージェントが見て、聞ける画面録画",
      heroDescription:
        "Clipsは無料でオープンソースの画面録画ツールです。バグ、フィードバック、手順の説明をAIエージェントと共有できます。",
      heroCta: "クリップを録画",
      useCasesHeading: "Clipsでできること",
      useCasesBody:
        "自分で録画したクリップや共有されたクリップから始めましょう。AIエージェントにコンテキストを渡し、必要なことを伝えてください。",
      useCase1Title: "録画されたフィードバックに対応する",
      useCase1Body:
        "録画したフィードバックをAIエージェントに渡し、プランにまとめてもらうか、依頼した変更の実装を手伝ってもらいましょう。",
      useCase2Title: "報告されたバグを調査する",
      useCase2Body:
        "バグの録画をAIエージェントと共有し、何が問題だったのかを調査して次のステップを考えてもらいましょう。",
      useCase3Title: "録画された指示から作成する",
      useCase3Body:
        "録画したブリーフを使って、プレゼンテーション、デザイン、コンテンツ、アプリの変更を作成するようAIエージェントに指示しましょう。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "録画、文字起こし、共有に必要なすべて",
      feature1Title: "エージェントが読める録画",
      feature1Body:
        "1つのエージェント読み取り可能なリンクを通じて、クリップの文字起こしとタイムスタンプ付き画像をAIエージェントと共有します。",
      feature2Title: "自動文字起こし",
      feature2Body:
        "録画、ミーティング、口述の文字起こしを取得します。文字起こしの行をクリックすると、その瞬間に移動して再生できます。",
      feature3Title: "ブラウザのデバッグログ",
      feature3Body:
        "Clips Chrome拡張機能で、録画と一緒にコンソールエラーや失敗したリクエストをキャプチャします。",
      feature4Title: "内蔵AIエージェント",
      feature4Body:
        "内蔵のAIエージェントに1つのクリップやライブラリ全体について質問し、チャットで文字起こしを編集させることもできます。",
      feature5Title: "検索可能な録画ライブラリ",
      feature5Body:
        "文字起こしを検索してクリップを見つけましょう。フォルダ、タグ、チームスペースで録画を整理できます。",
      feature6Title: "プッシュトゥトーク方式の口述入力",
      feature6Body:
        "デスクトップアプリでFnキーを押しながら、他のアプリに口述入力できます。文字起こしと整形済みのテキストは履歴で確認できます。",
      teammatesLine:
        "チームメンバーもプレーヤーで同じ録画を見ることができます。",
      teammatesLinkLabel: "エージェント共有ガイドを読む",
      finalCtaHeading: "次のクリップを役立てましょう",
      finalCtaBody:
        "説明を録画するか、共有されたクリップをAIエージェントに渡しましょう。",
      finalCtaButton: "クリップを録画",
      s002: "画面録画",
      s003: "ブラウザのデバッグログ",
      s004: "口述する",
      s005: "見える + 聞こえる",
      s006: "すべてのテンプレート",
      s007Primary: "AI が見て聞ける",
      s007Secondary: "画面録画。",
      s008: "ブラウザーのデバッグ ログを取得し、文字起こしを作成し、組み込みのディクテーションを使用できます。100% 無料、オープンソース、カスタマイズ可能。",
      s063: "パーソナライズされた提案を受け取る",
      s064: "このプロンプトを Claude、ChatGPT、または Cursor に貼り付けて、Clips がワークフローにどのような効果をもたらすかを確認してください。",
      s009: "試してみる",
      s010: "できること",
      s011: "サブスクリプション スタックを必要とせずに、1 つのアプリ、1 つのライブラリで記録、文字起こし、デバッグを行います。",
      s012: "ワンクリックで画面を録画",
      s013: "自動トランスクリプト",
      s014: "すべての画面録画、会議、ディクテーションの完全なトランスクリプトが取得されます。エージェントはそれを音声レイヤーとして使用でき、視聴者は任意の行をクリックしてその瞬間にジャンプできます。",
      s015: "プッシュツートークディクテーション",
      s016: "検索可能な Video ライブラリ",
      s017: "画面録画、会議記録、口述筆記はすべてまとめてインデックス化されます。タイトルだけでなく、発言内容に基づいてライブラリ全体を検索します。",
      s018: "すべてのトランスクリプトにわたる全文検索",
      s019: "フォルダー、タグ、チームワークスペース",
      s020: "タイムスタンプ付きのコメントと反応",
      s021: "ブランドのプレーヤーページ",
      s022: "プレーヤーを自己ホストします。ブランド、CTA、分析をカスタマイズします。それはあなたのコードです。",
      s023: "カスタム ドメインとテーマ",
      s024: "視聴回数、視聴率、離脱率",
      s025: "どのサイトにも埋め込み可能",
      s026: "エージェントによるビデオワークフロー",
      s027: "ライブラリについてエージェントに質問するか、共有 Clips リンクを別のエージェントに貼り付けます。トランスクリプトを読み取り、タイムスタンプ付きのフレームを検査し、キャプチャされたコンソール エラーとバグの背後にある失敗したリクエストを読み取り、記録から書面によるフォローアップの下書きを作成できます。",
      s028: "「今日のスタンドアップからアクションアイテムを引き出します」",
      s029: "「私が打ち上げ計画を説明した口述筆記を見つけてください」",
      s030: "「この会議のフォローアップメールの下書きを作成してください」",
      s031: "「このバグクリップのコンソールエラーを読んで、修正を提案してください。」",
      s032: "比較してみると",
      s033: "画面録画",
      s034: "はい",
      s035: "No",
      s036: "ブラウザのデバッグ キャプチャ (コンソール + ネットワーク)",
      s037: "Calendar で同期された会議メモ",
      s038: "プッシュトークディクテーション",
      s039: "AI の概要とアクションアイテム",
      s040: "限定",
      s041: "フルエージェント: 章、アクション、Q&A",
      s042: "エージェントがトランスクリプトとコードを編集",
      s043: "貼り付け可能なエージェント メディア リンク",
      s044: "トランスクリプトのみ",
      s045: "ログとスクリーンショットのバンドル",
      s046: "メモのみ",
      s047: "テキストのみ",
      s048: "トランスクリプト + タイムスタンプ付きフレーム",
      s049: "データの所有権",
      s050: "ベンダーのストレージ",
      s051: "ベンダーのクラウド",
      s052: "データだけでなく、アプリのコードそのものもあなたのものです。",
      s053: "価格設定",
      s054: "1 ユーザーあたり月額 $15-30",
      s055: "無料層と有料層",
      s056: "1 ユーザーあたり月額 $18-25",
      s057: "1 ユーザーあたり月額 $12-15",
      s058: "無料＆オープンソース",
      s059: "今すぐ始める",
      s060: "キャプチャする内容を選択して、Clips で録画を開始します。",
      s062: "すべてのテンプレートを表示",
      faq: {
        question1: "Agent-Native Clipsとは何ですか?",
        answer1:
          "Agent-Native Clipsは、バグ、フィードバック、手順の説明をAIエージェントと共有するための無料でオープンソースの画面録画ツールです。録画の文字起こしとタイムスタンプ付き画像をAIエージェントに提供し、人も同じクリップを視聴できます。",
        question2: "Claude、ChatGPT、Cursorと録画を共有できますか?",
        answer2:
          "Clipsはエージェントが読み取れるリンクを提供し、文字起こしとタイムスタンプ付きの画像が含まれます。両方を利用するには、エージェントがリンク先のコンテンツを開き、画像を読み取れる必要があります。一部のチャットモードは文字起こしは読めますが、画像は別途アップロードする必要があります。",
        question3: "画面を録画するのにChrome拡張機能は必要ですか?",
        answer3:
          "いいえ。Clipsのウェブアプリで録画できます。録画するタブのコンソールメッセージやネットワーク診断情報も必要な場合は、Chrome拡張機能を使ってください。",
        question4: "AIエージェントは私の画面録画を見ることができますか?",
        answer4:
          "Clipsでは、対応するAIエージェントが文字起こしとタイムスタンプ付き画像を通じて録画を理解できます。動画を再生するのではなくテキストと画像を使用するため、何が起きたかを質問したり、録画に基づいたタスクをAIエージェントに依頼したりできます。",
        question5: "共有された録画には誰がアクセスできますか?",
        answer5:
          "組織が設定を変更しない限り、録画はデフォルトで公開リンクを使用します。リンクを知っている人は誰でもアクセスできます。プライベートおよび組織限定のアクセスオプションも用意されており、プライベートなクリップは録画を公開せずに、一時的なリンクを通じてエージェントと共有できます。",
      },
      quickStart: {
        recordingMode: "録画モード",
        modeScreenCamera: "画面 + カメラ",
        modeScreenOnly: "画面のみ",
        modeCameraOnly: "カメラのみ",
        captureSource: "キャプチャ対象",
        surfaceWindow: "ウィンドウ",
        surfaceBrowser: "ブラウザタブ",
        surfaceScreen: "画面",
        audioSource: "音声ソース",
        defaultMicrophone: "デフォルトのマイク",
        startRecording: "録画を開始",
        uploadVideo: "動画をアップロード",
        importLoom: "Loom からインポート",
      },
    },
    content: {
      s001: "Content テンプレートのスクリーンショット",
      heroEyebrow: "Content",
      heroTitle: "AIエージェントで作業を作成・整理する",
      heroDescription:
        "Content は、ドキュメント、タスクリスト、データベースのための無料でオープンソースのワークスペースです。あなたとAIエージェントが一緒に読み書きできます。",
      heroCta: "作業を整理",
      useCasesHeading: "Content でできること",
      useCasesBody:
        "下書きに取り組んだり、やるべきことを管理したり、新しい依頼の詳細を集めたりできます。",
      useCase1Title: "コンテンツを書いてレビューする",
      useCase1Body:
        "AIエージェントにページの下書きや文章の修正、コメントの追加を依頼しましょう。どのように手伝ってもらうかは自分で選べます。",
      useCase2Title: "エージェントと一緒に作業を管理する",
      useCase2Body:
        "タスク、ステータス、次のステップを共有テーブルにまとめておきましょう。プロジェクトを進める中で、接続したAIエージェントに更新を依頼できます。",
      useCase3Title: "プロジェクトの依頼を集める",
      useCase3Body:
        "デザイン依頼やその他のチーム業務用にテーブルを用意しましょう。各フィールドに指示を書いておけば、AIエージェントが不足している詳細を尋ねられます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "書く、整理する、共同作業するために必要なすべて",
      feature1Title: "AIによる執筆とレビュー",
      feature1Body:
        "最初の下書きを作成したり、選択したテキストの変更を依頼したり、コメントを求めたりできます。AIエージェントはドキュメント内で直接作業します。",
      feature2Title: "ドキュメントとネストされたページ",
      feature2Body:
        "見出し、テーブル、画像、コードブロックを使ってページを書けます。関連ドキュメントをプロジェクトの下にまとめ、タイトルや内容で検索して見つけられます。",
      feature3Title: "データベースとビュー",
      feature3Body:
        "作業をテーブル、ボード、カレンダーで整理できます。担当者、日付、ステータス用のフィールドを追加でき、各行の背後には完全なドキュメントがあります。",
      feature4Title: "ページとフィールドの指示",
      feature4Body:
        "ページやデータベースのフィールドに何を含めるべきかを記述しましょう。求める情報や形式についてAIエージェントに指示を与えられます。",
      feature5Title: "接続されたAIエージェント",
      feature5Body:
        "Claude Code、Codex、Cursor などのツールからエージェントを接続し、組み込みのエージェントと並んでドキュメントやデータベースの読み書きができるようにします。",
      feature6Title: "チームでの共同作業",
      feature6Body:
        "ページを一緒に編集し、文章にコメントを残し、スレッドで返信できます。特定の人や組織と共有し、アクセスレベルを選択できます。",
      finalCtaHeading: "次のプロジェクトを Content で始めましょう",
      finalCtaBody:
        "ドキュメント、タスクリスト、またはチームがすでに使っているテーブルから始めましょう。",
      finalCtaButton: "作業を整理",
      s002: "すべてのテンプレート",
      s003: "MDX 用のオープンソース Obsidian",
      s004: "Obsidian などのローカル Markdown/MDX ファイルを編集し、豊富な対話型カスタム ブロックを生成し、ドキュメントを認識する AI エージェントを使用して書き込みます。",
      s005: "試す",
      s006: "書く",
      s007: "書式設定、見出し、コード ブロック、メディアを備えたローカル Markdown/MDX 用のリッチ エディター。",
      s008: "AI で絞り込む",
      s009: "選択範囲の書き換え、拡張、要約、またはトーンの変更を行います。",
      s010: "MDX ブロックを構築する",
      s011: "インタラクティブなコンポーネントを生成し、ドキュメント内で編集可能な状態に保ちます。",
      s012: "必要なものすべて",
      s013: "完全なコンテンツ ワークスペース - MDX の Obsidian のように、必要なときに Notion スタイルのコラボレーションが可能です。",
      s014: "プロジェクトとドキュメント",
      s015: "ネストされたドキュメントを含むプロジェクトに整理します。サイドバーツリーのナビゲーションと検索。",
      s016: "ブランドを意識した AI",
      s017: "エージェントはあなたの声、スタイルガイド、口調を学習します。どのドラフトもあなたらしく聞こえます。",
      s018: "双方向 Notion 同期。 Notion からページをインポートし、ローカルで編集し、変更をプッシュバックします。",
      s019: "ローカル Markdown/MDX ファイル",
      s020: "Obsidian のようにリポジトリ ドキュメントを直接編集し、変更をプレビューし、ホスト モードを使用するときにそれらを同期します。",
      s021: "カスタム MDX ブロック",
      s022: "インタラクティブなローカル コンポーネントを生成し、MDX に挿入し、ドキュメント UI からプロパティを編集します。",
      s023: "スクリプトの自動化",
      s024: "コンテンツのバッチ生成、相互参照、パイプラインの公開。",
      s025: "自己改善",
      s026: "エージェントはアプリ自体を変更します。新しいワークフローが必要ですか?ちょっと聞いてください。",
      s027: "ここに書いてどこにでも公開",
      s028: "スクリプト経由でヘッドレス CMS に接続します。エージェントはワークフロー全体を処理します。",
      s029: "エージェントはパブリッシュスクリプトを自律的に実行します",
      s030: "Markdown、HTML、または任意の形式",
      s031: "ファイルファーストワークフロー向けのオプションのローカル Markdown/MDX 同期",
      s032: "エディターでのコンテンツの下書き",
      s033: "「これをWordPressに公開してください」",
      s034: "エージェントが公開スクリプトを実行する",
      s035: "Content があなたのサイトに公開されます",
      s036: "比較してみると",
      s037: "編集者 UI",
      s038: "フル、リジッド",
      s039: "Chat のみ",
      s040: "完全にカスタマイズ可能",
      s041: "ブランド認知度",
      s042: "会話ごと",
      s043: "粘り強く訓練された",
      s044: "ローカル MDX ファイル",
      s045: "一部のツールの Markdown",
      s046: "手動でコピー＆ペースト",
      s047: "カスタム ブロックを使用したファイルの直接編集",
      s048: "CMS公開",
      s049: "別のステップ",
      s050: "統合されたワークフロー",
      s051: "カスタマイズ",
      s052: "プラグインのみ",
      s053: "プロンプトのみ",
      s054: "完全なソースコード",
      s055: "価格設定",
      s056: "座席ごと",
      s057: "定期購入",
      s058: "無料＆オープンソース",
      s059: "数分で始められます",
      s060: "MDX ドキュメントを持参し、インタラクティブなブロックを生成し、AI で作成を開始します。",
      s061: "ドキュメントを読む",
      s062: "すべてのテンプレートを表示",
      faq: {
        question1: "Agent-Native Content とは何ですか？",
        answer1:
          "Agent-Native Content は、ドキュメント、タスク、データベースのための無料でオープンソースのワークスペースです。AI ドキュメントエディターと、構造化されたテーブルや共有ページを組み合わせており、人と接続された AI エージェントが一緒に読み書きできます。",
        question2: "Content で自分の AI エージェントを使えますか？",
        answer2:
          "はい。Content は Claude Code、Codex、Cursor などの対応ツール向けに MCP 接続を提供します。接続してアクセスを許可すると、エージェントは利用可能なドキュメントやデータベースを操作できるようになります。Content 組み込みのエージェントも利用できます。",
        question3:
          "書き直さずに、AI に文章をレビューしてもらうことはできますか？",
        answer3:
          "はい。AI エージェントにドキュメントや箇所へのコメントを依頼できます。フィードバックを読んで自分で修正することも、エージェントにテキストの編集を頼むこともできます。コメントを依頼するだけなら、執筆をエージェントに任せる必要はありません。",
        question4:
          "Content でタスクの管理やチームからの依頼の収集はできますか？",
        answer4:
          "はい。担当者、ステータス、納期、次のステップといったフィールドを持つデータベースを作成できます。各フィールドに何を入力すべきかの説明を加えておくと、その説明がエントリーの作成・更新時に AI エージェントの手がかりとなり、不足している情報を尋ねることもできます。",
        question5:
          "誰が編集できるかを管理し、以前のバージョンに戻すことはできますか？",
        answer5:
          "はい。新しいドキュメントは初期設定で非公開です。閲覧者、編集者、管理者のいずれかのアクセス権で共有でき、ページのバージョン履歴を使って以前のスナップショットに復元できます。スナップショットを復元すると、ページの現在の内容が置き換わります。",
      },
    },
    design: {
      s001: "Design テンプレートのスクリーンショット",
      heroEyebrow: "Design",
      heroTitle: "AIエージェントでインタラクティブなプロトタイプをデザイン",
      heroDescription:
        "Designは無料でオープンソースのAIデザイン・プロトタイピングツールです。ブランドに沿ったページや製品インターフェースを作成し、デザインは自分で編集できます。",
      heroCta: "無料でデザイン",
      useCasesHeading: "Designでできること",
      useCasesBody:
        "構築する前に、新しいページやプロダクトフロー、インターフェースを検討しましょう。要件と重要なポイントをAIエージェントに伝えてください。",
      useCase1Title: "ランディングページのアイデアを検討する",
      useCase1Body:
        "キャンペーンや製品の要件を、ランディングページのプロトタイプに変換しましょう。メッセージ、レイアウト、CTAをチームでレビューできます。",
      useCase2Title: "プロダクトフローを検討する",
      useCase2Body:
        "オンボーディング、サインアップ、チェックアウトのフローをプロトタイプ化しましょう。実装に着手する前に、各ステップを確認して体験を磨き上げられます。",
      useCase3Title: "ダッシュボードや社内ツールをデザインする",
      useCase3Body:
        "ワークフローの要件を、ダッシュボードや管理画面に変換しましょう。ユーザーが情報を見つけ、日々のタスクを完了する流れを検討できます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "デザイン、プロトタイプ作成、共有に必要なすべて",
      feature1Title: "インタラクティブなプロトタイプ",
      feature1Body:
        "必要なページやフローを説明するだけです。AIエージェントが、プレビューで試せるインタラクション付きのHTMLプロトタイプを作成します。",
      feature2Title: "AIとビジュアル編集",
      feature2Body:
        "ビジュアルコントロールでテキスト、間隔、スタイルを調整するか、AIエージェントにレイアウトやインタラクションの変更を依頼できます。",
      feature3Title: "デザインバリエーションの比較",
      feature3Body:
        "AIエージェントに複数のデザインの方向性を依頼しましょう。キャンバス上で比較し、方針を選んでさらに磨き込めます。",
      feature4Title: "再利用可能なブランドスタイル",
      feature4Body:
        "色、タイポグラフィ、スタイルを含むデザインシステムをリンクしましょう。プロジェクト全体で、新しいデザインや修正の指針として利用できます。",
      feature5Title: "デザインレビューのコメント",
      feature5Body:
        "特定の要素にフィードバックをピン留めして、文脈を明確に保てます。コメントをAIエージェントに送るだけで、修正を進められます。",
      feature6Title: "HTMLエクスポートとコードの引き継ぎ",
      feature6Body:
        "HTMLまたはデザインファイルのZIPをエクスポートできます。開発者やコーディングエージェントにプロトタイプとコンテキストを渡せば、実装を引き継げます。",
      finalCtaHeading: "次のデザインを始めましょう",
      finalCtaBody:
        "要件を持ち込んでください。可能性を探り、細部を磨き上げましょう。",
      finalCtaButton: "無料でデザイン",
      s002: "説明する",
      s003: "生成する",
      s004: "絞り込む",
      s005: "すべてのテンプレート",
      s006: "オープンソースのデザインワークスペース",
      s007: "インタラクティブなデザインとプロトタイプを作成できます。使い慣れたツールで調整するか、会話の編集で仕上げられます。どこへでもエクスポートできます。",
      s008: "何かをデザインする",
      s009: "仕組み",
      s010: "必要なものすべて",
      s011: "ソースを作成して改良するエージェントを備えたプロトタイプ スタジオ。",
      s012: "完全な HTML プロトタイプ",
      s013: "プレビュー iframe でレンダリングされ、直接エクスポートできる自己完結型 Alpine/Tailwind HTML を生成します。",
      s014: "バリアントの生成",
      s015: "多方向から始めてアプリ内で比較し、最強のデザインを磨き続けます。",
      s016: "コントロールを微調整する",
      s017: "エージェントがより大きな構造変更やコピー変更を処理しながら、一般的な設計変数を視覚的に調整します。",
      s018: "会話の編集",
      s019: "「見出しをもっと太字にする」「温かみのあるパレットを試す」「CTA ボタンを追加する」。エージェントは、基礎となる HTML を更新します。",
      s020: "Design システム",
      s021: "再利用可能なデザイン システムの設定を保存すると、新しい世代が製品言語に近づきます。",
      s022: "どこにでもエクスポート",
      s023: "共有または引き継ぎの準備ができたら、生成されたプロトタイプから HTML、ZIP、または PDF をエクスポートします。",
      s024: "ソースファーストプレビュー",
      s025: "プレビューは、エージェントが編集し、エクスポートで使用するものと同じ HTML からレンダリングされるため、コンセプトとハンドオフの間の変換が少なくなります。",
      s026: "生成されたプロトタイプの iframe プレビュー",
      s027: "エクスポート可能な HTML、ZIP、および PDF アーティファクト",
      s028: "会話の洗練",
      s029: "エージェントはプロトタイプ ソースを編集します。平易な英語の指示は、コピー、レイアウト、色、間隔、およびインタラクションの変更になります。",
      s030: "「これをもっとプレミアムに見せてください」",
      s031: "「暗めのカラーパレットを試してください」",
      s032: "「ヒーローのレイアウトをより編集的にする」",
      s033: "「これの 3 つのバリエーションを生成します」",
      s034: "比較してみると",
      s035: "静的モックアップツール",
      s036: "ワンショットジェネレーター",
      s037: "ビジュアルエディター",
      s038: "ビジュアルファースト",
      s039: "プロンプトファースト",
      s040: "エージェント + プレビュー + コード",
      s041: "AI世代",
      s042: "制限付き/プラグイン",
      s043: "ワンショットプロンプト",
      s044: "反復的、会話的",
      s045: "編集可能な出力",
      s046: "ツールネイティブファイル",
      s047: "静的な場合が多い",
      s048: "HTML/CSS/JS を完了する",
      s049: "カスタマイズ",
      s050: "プラグインのみ",
      s051: "プロンプトのみ",
      s052: "完全なソースコード",
      s053: "価格設定",
      s054: "1ユーザーあたり月額 $15 から",
      s055: "画像ごとのクレジット",
      s056: "無料＆オープンソース",
      s057: "数分で始められます",
      s058: "テンプレートから始め、ソースを編集するエージェントを使用して対話型プロトタイプの生成を開始します。",
      s059: "ドキュメントを読む",
      s060: "すべてのテンプレートを表示",
      s061: "100% 無料、オープンソース、カスタマイズ可能。",
      faq: {
        question1: "Agent-Native Designとは何ですか？",
        answer1:
          "Agent-Native Designは、無料でオープンソースのAIデザイン・プロトタイピングツールです。AIエージェントとインタラクティブなHTMLプロトタイプを作成し、ブランドを適用して、ビジュアルコントロールやチャットでデザインを調整できます。仕上がりをフィードバック用に共有したり、開発用にエクスポートしたりできます。",
        question2: "AIが生成した後でもデザインを編集できますか？",
        answer2:
          "はい。ビジュアルコントロールでテキスト、間隔、スタイルを調整するか、AIエージェントにデザインの変更を依頼できます。複数の方向性を比較し、選んだものをさらに磨き続けられます。",
        question3: "自社のデザインシステムを使用できますか？",
        answer3:
          "はい。デザインシステムをリンクすると、色、タイポグラフィ、スタイル、ブランドの指示を反映できます。複数のデザインで再利用でき、AIエージェントによる修正のコンテキストとしても使用できます。",
        question4: "Figmaのデザインを扱えますか？",
        answer4:
          "はい。DesignはFigmaのインポートワークフローと、Figma対応の専用SVGエクスポートに対応しています。デザインを移行した後は、フォント、レイアウト、編集可能な要素を確認してください。互換性は元データとエクスポート形式に依存します。",
        question5: "何をエクスポートできますか？完成したアプリになりますか？",
        answer5:
          "HTMLまたはデザインファイルのZIPをエクスポートできるほか、コーディングエージェントへの引き継ぎを準備できます。プロトタイプは開発の出発点となるものであり、アプリケーションロジック、連携、テスト、デプロイには引き続き実装とレビューが必要です。HTMLエクスポートは外部のランタイムリソースを使用する場合があります。",
      },
    },
    dispatch: {
      s001: "Dispatch テンプレートのスクリーンショット",
      heroEyebrow: "Dispatch",
      heroTitle: "AI エージェントを一箇所でまとめて調整",
      heroDescription:
        "Dispatch は、接続された Agent-Native アプリへの作業の委任、定期タスクのスケジュール設定、共有接続の管理を行う、無料のオープンソース AI エージェントオーケストレーションアプリです。",
      heroCta: "タスクを委任",
      useCasesHeading: "Dispatch でできること",
      useCasesBody:
        "接続されたアプリにサポートを依頼したり、定期的な更新を設定したり、対応が必要なエージェントの実行を調査したりできます。",
      useCase1Title: "1 つの会話から作業を委任する",
      useCase1Body:
        "指標のサマリーや返信の下書きを依頼します。Dispatch が接続された Analytics または Mail エージェントにリクエストを渡し、結果を返します。",
      useCase2Title: "定期的なチーム更新を設定する",
      useCase2Body:
        "接続されたアプリから日次の指標サマリーや週次ダイジェストをスケジュールします。結果の送信先となる設定済みのチャンネルまたは受信箱を選択します。",
      useCase3Title: "エージェントの活動を調査する",
      useCase3Body:
        "タスクの直近の実行結果とエラーを確認します。利用可能なスレッドやモニタリングの詳細を使って、対応が必要なワークフローで何が起きたかを調査します。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "委任、スケジュール設定、モニタリングに必要なすべて",
      feature1Title: "アプリ間の委任",
      feature1Body:
        "その作業を処理できる接続済みアプリにリクエストを送信します。各アプリは独自のエージェント、アクション、データを使って応答します。",
      feature2Title: "メッセージ連携",
      feature2Body:
        "Slack や Telegram などのチャンネルを接続してリクエストを送信し、返信を受け取ります。ID を連携させることで、Dispatch はどのワークスペースユーザーが依頼しているかを把握します。",
      feature3Title: "スケジュールされたタスク",
      feature3Body:
        "定期的な作業にスケジュールを設定します。タスクが有効かどうか、直近の実行日時、次回の実行日時、記録されたエラーを確認できます。",
      feature4Title: "保存済みの送信先",
      feature4Body:
        "Slack チャンネル、Telegram チャット、メールアドレスを送信先として保存します。スケジュール結果に再利用し、送信状況を確認できます。",
      feature5Title: "共有インテグレーション",
      feature5Body:
        "プロバイダー接続を一度設定し、それを必要とするアプリにアクセス権を付与します。Dispatch で共有接続とアプリのアクセス権を管理します。",
      feature6Title: "ワークスペース変更の承認",
      feature6Body:
        "共有リソースや設定に対する Dispatch 自身の変更について、別の管理者によるレビューを必須にします。チームのワークスペースで保留中のリクエストをレビューし、承認または却下します。",
      finalCtaHeading: "1 つの連携タスクから始めましょう",
      finalCtaBody:
        "必要なアプリを選んで、Dispatch に作業の調整を依頼しましょう。",
      finalCtaButton: "タスクを委任",
      s002: "+ Telegram 対応",
      s003: "エージェント間",
      s004: "記憶",
      s005: "定期ジョブ",
      s006: "すべてのテンプレート",
      s007: "エージェントの本拠地",
      s008: "Slack、Telegram、または任意のメッセンジャーからエージェントに話しかけると、他のアプリにルーティングされます。ジョブ、メモリ、承認、A2A 委任がすべて 1 か所にまとめられています。",
      s009: "試す",
      s010: "できること",
      s011: "Dispatch は、エージェント ネイティブ スタック全体のメッセンジャーに面したフロント ドアです。",
      s012: "スレッド コンテキスト、Block Kit の返信、インライン承認による双方向メッセージング。どこからでも話せます。",
      s013: "Dispatch は、A2A プロトコルを介して他のエージェント ネイティブ アプリに作業をルーティングします。 Mail、スライド、デザイン — すべて 1 つのチャットからアクセスできます。",
      s014: "定期的なジョブ",
      s015: "毎日のスタンドアップ、週ごとのダイジェスト、時間ごとのチェックなど、cron でエージェントを実行するようにスケジュールします。結果がメッセンジャーに届きます。",
      s016: "承認",
      s017: "Slack のワンタップ承認の背後で機密性の高いアクションをゲートします。アクションごとに構成: 電子メールの送信、更新の投稿、自動化の実行。",
      s018: "永続的なエージェントメモリ",
      s019: "Dispatch は、会話、スレッド、チャネル全体のコンテキストを記憶します。好みを一度伝えれば、それが引き継がれます。",
      s020: "すべての会話から自動的に取得された学習内容",
      s021: "ユーザーごと、組織ごと、およびグローバルのメモリ スコープ",
      s022: "エージェントが記憶している内容を検査して編集する",
      s023: "クロスアプリルーティング",
      s024: "Dispatch はハブです。他のエージェント ネイティブ アプリに接続すると、すべてのリクエストがジョブを実行できるエージェントにルーティングされます。",
      s025: "「デザインチームにデッキを送る」 → Slides エージェント",
      s026: "「最新の営業メールに返信」 → Mail エージェント",
      s027: "「今四半期のイベントの概要」 → Analytics エージェント",
      s028: "どこからでもエージェントに相談できます",
      s029: "Slack の 7 AM にエージェントに DM を送り、電車の中で Telegram からフォローアップし、「スレッドを開く」ボタンを含む Block Kit の返信を受け取り、完全な会話に移ります。",
      s030: "「明日のカレンダーには何が入っているの？」",
      s031: "「Monday オールハンド用のデッキを作成してください」",
      s032: "「平日は毎朝 9 AM に朝のスタンドアップを実行します」",
      s033: "「デプロイが完了したら教えてください」",
      s034: "比較してみると",
      s035: "AI アシスタントを終了しました",
      s036: "クロスアプリルーティング",
      s037: "ボットごと",
      s038: "単品",
      s039: "ベンダー定義",
      s040: "永続的、範囲限定、検査可能",
      s041: "カスタムコード",
      s042: "限定",
      s043: "カスタマイズ",
      s044: "SDK配管",
      s045: "閉店",
      s046: "完全なソースコード",
      s047: "価格設定",
      s048: "アプリごとの料金",
      s049: "1ユーザーあたり月額 $20 から",
      s050: "無料＆オープンソース",
      s051: "数分で始められます",
      s052: "テンプレートから始め、Slack または Telegram に接続し、すべての会話にエージェントを入れます。",
      s053: "ドキュメントを読む",
      s054: "すべてのテンプレートを表示",
      faq: {
        question1: "Agent-Native Dispatch とは何ですか？",
        answer1:
          "Agent-Native Dispatch は、Agent-Native ワークスペース向けの無料のオープンソース AI エージェントオーケストレーションアプリです。接続されたアプリ間のリクエストを調整し、対応チャンネルからのメッセージを受信し、定期タスクをスケジュールし、共有インテグレーションを管理します。",
        question2: "Dispatch はどのアプリと連携できますか？",
        answer2:
          "Dispatch は、ワークスペース内で接続され利用可能なアプリ（Analytics や Mail など）に作業を委任します。各アプリは自身のタスクとデータを処理します。Dispatch にそれらのアプリを使わせる前に、関連する接続と権限を設定してください。",
        question3: "Slack や Telegram から Dispatch を使えますか？",
        answer3:
          "はい。必要に応じてメッセージングチャンネルを設定し、ID をワークスペースアカウントに連携させます。Dispatch はそのチャンネルを通じてリクエストを受け取り、結果を返すことができます。チャンネルを接続しても、すべての送信者にすべてのアプリへのアクセス権が自動的に付与されるわけではありません。",
        question4: "エージェントはスケジュールに沿ってタスクを実行できますか？",
        answer4:
          "はい。定期タスクを設定し、必要に応じてその結果の送信先を設定します。Dispatch はタスクの直近の実行、次回の実行、エラー状態を表示するので、正常に実行されたかどうかを確認できます。",
        question5:
          "Dispatch の承認は、エージェントが行うすべての操作をカバーしますか？",
        answer5:
          "いいえ。チームのワークスペースでは、Dispatch は共有リソースや設定に対する自身の変更についてレビューを必須にできます。メール送信など、接続されたアプリ内部のアクションは、それぞれのアプリ自体の制御に従います。Dispatch の承認キューは、すべてのエージェント操作に対する万能なゲートではありません。",
      },
    },
    forms: {
      s001: "Forms テンプレートのスクリーンショット",
      heroEyebrow: "Forms",
      heroTitle: "AIエージェントでフォームを作成",
      heroDescription:
        "Formsは、アンケートや申込みフォーム、依頼フォームを作成できる無料のオープンソースAIフォームビルダーです。質問は自分で編集でき、回答の分析はAIエージェントが手伝います。",
      heroCta: "フォームを作成",
      useCasesHeading: "Formsでできること",
      useCasesBody:
        "顧客からのフィードバックを集めたり、イベントの参加者を登録したり、チームが依頼対応に必要な情報を集めたりできます。",
      useCase1Title: "顧客からのフィードバックを集める",
      useCase1Body:
        "評価、選択式の質問、記述式の回答で顧客の体験を尋ねます。集まったフィードバックの要約をAIエージェントに任せられます。",
      useCase2Title: "申込みや登録を集める",
      useCase2Body:
        "ウェビナー、イベント、製品の順番待ちリスト用のフォームを作成します。連絡先や希望条件を集め、後で送信内容を確認・エクスポートできます。",
      useCase3Title: "プロジェクトの依頼を集める",
      useCase3Body:
        "デザイン依頼、プロジェクトの概要、社内サポートなどのためのフォームを用意します。締め切りや要件など、チームに必要な情報を尋ねられます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "作成から共有、確認までに必要なすべて",
      feature1Title: "AIによるフォーム生成",
      feature1Body:
        "集めたい内容を説明すると、AIエージェントがフォームを作成します。質問の追加や既存フィールドの修正も依頼できます。",
      feature2Title: "ビジュアルなフィールド編集",
      feature2Body:
        "ラベル、選択肢、必須項目、質問の順序を自分で編集できます。テキスト、メール、複数選択、日付、評価、スケールなどのフィールドタイプを選べます。",
      feature3Title: "条件分岐の質問",
      feature3Body:
        "前の回答が条件に一致したときに追加の質問を表示します。たとえば「その他」を選んだ場合に詳細を尋ねられます。",
      feature4Title: "公開フォームリンク",
      feature4Body:
        "フォームを公開してリンクを共有します。完了メッセージやリダイレクトを設定し、回答の受付をやめるときはフォームを閉じられます。",
      feature5Title: "回答の分析とエクスポート",
      feature5Body:
        "テーブルで送信内容を確認したり、AIエージェントに要約や傾向をまとめてもらったりできます。回答テーブルはCSVとしてダウンロードできます。",
      feature6Title: "送信内容の連携",
      feature6Body:
        "Slack、Discord、Googleスプレッドシート、またはWebhookへの配信を設定します。新しい回答は、そのフォームに設定した送信先へ届きます。",
      finalCtaHeading: "次のフォームを作成しましょう",
      finalCtaBody: "集めたい内容をAIエージェントに伝えてください。",
      finalCtaButton: "フォームを作成",
      s002: "説明する",
      s003: "生成する",
      s004: "ルート",
      s005: "すべてのテンプレート",
      s006Primary: "Typeform および Google Forms に代わる",
      s006Secondary: "オープンソースの AI",
      s007: "プロンプトから完全なフォームを生成し、会話形式でフィールドを調整し、送信を Slack、Discord、Google Sheets、または Webhook にルーティングします。データとワークフローを所有します。回答ごとに料金はかかりません。",
      s008: "試す",
      s009: "仕組み",
      s010: "必要なものすべて",
      s011: "AI が組み込まれた完全なフォーム ビルダー。",
      s012: "すべてのフィールドタイプ",
      s013: "テキスト、電子メール、番号、長いテキスト、選択、複数選択、チェックボックス、ラジオ、日付、評価、スケール。",
      s014: "視野編集",
      s015: "エディターで、またはエージェントに依頼して、ラベル、プレースホルダー、オプション、必要な状態、およびフィールドの順序を更新します。",
      s016: "カスタムスタイリング",
      s017: "色、フォント、レイアウトをブランドに合わせてください。あるいは、エージェントに「当社のマーケティング サイトのようにしてほしい」と依頼してください。",
      s018: "提出の統合",
      s019: "各応答が到着したときに、構造化された送信を Slack、Discord、Google Sheets、または Webhook に送信します。",
      s020: "公開共有ページ",
      s021: "各フォームは、完全な SEO を含むパブリック URL を取得します。任意のサイトに埋め込むか、独自のドメインでホストします。",
      s022: "提出物ダッシュボード",
      s023: "並べ替え可能なテーブル、フィルター、CSV エクスポート、および送信ごとの詳細ビュー。すべてのデータは SQL データベース内に存在します。",
      s024: "ビジュアル + 会話型編集",
      s025: "フィールドをドラッグし、ラベルを編集し、検証を設定します。または、変更を説明するだけで、エージェントは同じフォーム スキーマを更新します。",
      s026: "ドラッグアンドドロップによるフィールドの並べ替え",
      s027: "エディターと一緒にライブプレビュー",
      s028: "完全な履歴を元に戻す/やり直す",
      s029: "会話フォームの構築",
      s030: "フィールドごとの作業を省略します。フォームを一度説明してから、わかりやすい言葉で修正します。",
      s031: "「求人応募フォームを作成する」",
      s032: "「必要な経験レベルのドロップダウンを追加」",
      s033: "「メール欄を必須にする」",
      s034: "「各提出物をSlackに投稿してください」",
      s035: "比較してみると",
      s036: "AI フォームジェネレータ",
      s037: "ビジュアルエディター",
      s038: "はい、テンプレートにバインドされています",
      s039: "限定/なし",
      s040: "ビジュアル + エージェント + コード",
      s041: "AI世代",
      s042: "なし / 基本",
      s043: "ワンショット、リジッド",
      s044: "反復的、会話的",
      s045: "提出の統合",
      s046: "マニュアル",
      s047: "限定",
      s048: "データの所有権",
      s049: "ベンダーのサーバー",
      s050: "ベンダーホスト型",
      s051: "SQL データベース",
      s052: "価格設定",
      s053: "回答ごとの料金",
      s054: "定期購入",
      s055: "無料＆オープンソース",
      s056: "数分で始められます",
      s057: "テンプレートから始めて、完全に所有する提出物の収集を開始します。",
      s058: "ドキュメントを読む",
      s059: "すべてのテンプレートを表示",
      faq: {
        question1: "Agent-Native Formsとは何ですか？",
        answer1:
          "Agent-Native Formsは無料でオープンソースのAIフォームビルダーです。AIエージェントでフォームやアンケートを作成し、フィールドを視覚的に編集し、公開リンクを発行して、同じアプリ内で回答を確認・分析できます。",
        question2: "AIが作成したフォームを後から編集できますか？",
        answer2:
          "はい。質問、ラベル、選択肢、必須項目、フィールドの順序をビジュアルエディターで変更するか、AIエージェントに変更を依頼できます。どちらの方法でも同じフォームが更新されます。以前の回答に基づいて条件付きの質問を追加することもできます。",
        question3: "フォームに回答するのにアカウントは必要ですか？",
        answer3:
          "いいえ。公開されたフォームの公開リンクを持つ人は誰でもアカウントなしで回答を送信できます。下書き状態のフォームは公開されず、締め切ったフォームは新しい回答を受け付けなくなります。",
        question4: "匿名でフィードバックを集めることはできますか？",
        answer4:
          "はい。匿名モードを有効にすると、回答者の身元や送信元のメタデータが省略されます。氏名やメールアドレスなど本人を特定できる情報を尋ねる質問を外しておけば、回答を匿名のままにできます。",
        question5:
          "回答をGoogleスプレッドシートやSlackに送ることはできますか？",
        answer5:
          "はい。フォームの送信先を設定すれば可能です。SlackとDiscordはWebhook URLを使用します。GoogleスプレッドシートはデプロイされたGoogle Apps Scriptエンドポイントが送信内容を受け取る必要があり、スプレッドシートのリンクだけでは機能しません。Webhookを使うか、回答をCSVとしてエクスポートすることもできます。すべての回答をCSVまたはJSONでエージェントがエクスポートするには、接続済みのファイルストレージが必要です。",
      },
    },
    mail: {
      faq: {
        question1: "Agent-Native Mailとは何ですか？",
        answer1:
          "Agent-Native Mailテンプレートは無料のオープンソースです。AIメールアシスタントを備えたGmail用メールクライアントです。メッセージを読んで検索したり、会話を要約したり、返信を下書きしたり、受信トレイやAIエージェントを通じてメールを整理したりできます。",
        question2: "既存のGmailアカウントでMailを使えますか？",
        answer2:
          "はい。既存のGmailアカウントを接続すれば、Mailでメールの読み書きができます。複数のGmailアカウントを接続して、まとめて検索することもできます。Mailは新しいメールアドレスを提供するものではなく、現時点ではOutlookなど他のメールプロバイダーではなくGmailに対応しています。",
        question3: "AIエージェントは承認なしにメールを送信しますか？",
        answer3:
          "チャットでAIエージェントにメール送信を依頼した場合、送信には承認が必要です。自動化によってトリガーされる送信も、Mailの設定で自動送信を明示的に有効にしない限り、承認が必要です。送信前に下書きを確認・編集できます。",
        question4: "AIは受信トレイを自動的に整理できますか？",
        answer4:
          "はい。受信したメッセージにラベルを付けたり、アーカイブしたり、スターを付けたり、既読にしたりするルールを自然な言葉で作成できます。Mailは送信者や件名などの条件によるネイティブのGmailフィルタにも対応しています。Gmailフィルタは Gmail上で動作するため、Mailを閉じていても機能し続けます。",
        question5:
          "チームメンバーが自分の代わりにメールを準備してレビューを依頼できますか？",
        answer5:
          "はい。チームメンバーが下書きをリクエストすると、あなたのレビューキューに表示されます。それを開いてメッセージを編集し、準備ができたら送信できます。依頼した本人があなたに代わって送信することはできません。送信を管理するのは下書きの所有者、または組織の管理者です。",
      },
      s001: "Mail テンプレートのスクリーンショット",
      heroEyebrow: "Mail",
      heroTitle: "Jevで受信トレイを思いどおりに",
      heroDescription:
        "Jevに自然な言葉で大切なことを伝えましょう。人が書いたGitHubのコメントを残し、上司のメールを優先し、ボット通知を整理して、あなたの修正から学習します。",
      heroCta: "受信トレイを管理",
      mobileArchiveToast: "ボット通知1,167件をアーカイブ · PRコメント4件を保持",
      useCasesHeading: "Jevが支える、もっと賢い受信トレイ",
      useCasesBody:
        "自然な言葉でルールを設定できます。Jevが大切な人や会話を優先し、適切なラベルを付け、繰り返し届くメールを受信時にアーカイブします。",
      useCase1Title: "人からの返信を残し、ボット通知を整理",
      useCase1Body:
        "重要な内容をJevに伝えましょう。GitHubのプルリクエストへの人からのコメントはProductに残し、ボット通知はアーカイブして、上司のメールはImportantに移動します。プロンプトでルールを調整し、フィードバックで迷惑メールの判定も改善できます。",
      useCase2Title: "すべてのメールに最適なラベルを",
      useCase2Body:
        "Jevはキーワードだけでなく会話の意味に基づいて分類するため、顧客メモ、領収書、調査メールを適切な場所に整理できます。",
      useCase3Title: "定型業務を自動化する",
      useCase3Body:
        "バックグラウンドで新しいメールにラベルを付けたりアーカイブしたりするルールを設定し、いつでも必要なときに実行履歴を確認できます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "メールの読み書きと整理に必要なすべて",
      feature1Title: "優先ソート",
      feature1Body:
        "受信したスレッドを緊急度とコンテキストに基づいてランク付けすることで、期限や返信を待っている人が上位に表示されます。",
      feature2Title: "コンテキストAIラベル",
      feature2Body:
        "会話の内容ごとにメッセージを分類し、類似したメールが到着するたびにグループ化します。",
      feature3Title: "エージェント主導の受信トレイ",
      feature3Body:
        "エージェントに、表示している受信トレイからの検索、要約、ラベル付け、アーカイブ、スター付け、または返信の準備を依頼します。",
      feature4Title: "バックグラウンドの自動化",
      feature4Body:
        "受信メッセージに平易なルールを適用し、メールが実行したアクションを検査します。",
      feature5Title: "送信する前に確認してください",
      feature5Body:
        "エージェントに返信の下書きまたは修正を依頼し、受信トレイから送信される前に確認して編集します。",
      feature6Title: "使うほど賢くなる迷惑メールフィルター",
      feature6Body:
        "誤って除外されたメールを必要なものとして戻すか、不要なメールを報告してください。Jevは修正内容を学び、似たメールにも反映します。",
      finalCtaHeading: "次のメールから始めましょう",
      finalCtaBody:
        "会話を開いて、AIエージェントに要約や返信の下書きを頼んでみましょう。",
      finalCtaButton: "受信トレイを管理",
      s002: "キーボードファースト",
      s003: "受信トレイのトリアージ",
      s004: "ビュー",
      s005: "カスタマイズ可能",
      s006: "すべてのテンプレート",
      s007Primary: "Superhuman および Gmail の",
      s007Secondary: "オープンソース代替品",
      s008: "試す",
      s009: "ホストされたデモは、Gmail アクセスに Agent-Native の共有 Google アプリを使用するため、Google は続行する前に確認を求める場合があります。ローカルで実行して、独自の Google OAuth クライアントを使用します。",
      s010: "できること",
      s011: "電子メール クライアントを完全に所有する AI を搭載した受信トレイに置き換えるのに必要なものがすべて揃っています。",
      s012: "キーボードショートカット",
      s013: "AI トリアージ",
      s014: "エージェントは受信トレイを読み、重要なことを明らかにし、返信の下書きを作成し、定期的な電子メールを自動的に処理します。自動ラベル付けと自動アーカイブの自動化を設定します。",
      s015: "スマート検索",
      s016: "受信箱全体にわたる自然言語検索。 「先週の予算に関するメール」は十分に機能します。",
      s017: "自己改善",
      s018: "エージェントはアプリ自体を変更します。カスタムフォルダー、フィルター、自動化が必要ですか?ちょっと聞いてください。",
      s019: "AI-パワード受信トレイ管理",
      s020: "エージェントに、自然言語の指示からのトリアージ、ラベル付け、アーカイブ、および回答の下書きなどの重労働を行わせます。",
      s021: "自動ラベル付け、優先順位の並べ替え、および自動アーカイブ ルール",
      s022: "AI が作成した定型メッセージに対する返信",
      s023: "スレッドの要約とアクションアイテム",
      s024: "キーボードファースト作成",
      s025: "思考のスピードでメールを書いて送信できます。フルキーボードナビゲーション、Notion スタイルのショートカット、および AI 支援の製図。",
      s026: "一度に複数のメールを作成できる複数の下書きタブ",
      s027: "AI は短い下書きを完全な電子メールに展開します",
      s028: "後で送信、スヌーズ、フォローアップのリマインダーを送信",
      s029: "エージェントによる電子メール ワークフロー",
      s030: "エージェントは自然言語を使用してメールを読み、下書きし、整理します。すべてのワークフローは、検査および拡張できるスクリプトです。",
      s031: "「今週の未読メールをまとめてください」",
      s032: "「投資家最新情報スレッドへの返信の下書きを作成する」",
      s033: "「7 日以上経過したすべてのニュースレターをアーカイブする」",
      s034: "「私からの返信を待っているすべてのメールを検索する」",
      s035: "比較してみると",
      s036: "キーボードショートカット",
      s037: "基本",
      s038: "素晴らしい",
      s039: "完全にカスタマイズ可能",
      s040: "AI の支援",
      s041: "スマート作成",
      s042: "AI が返信します",
      s043: "フルエージェント: トリアージ、ドラフト、自動化",
      s044: "カスタマイズ",
      s045: "設定のみ",
      s046: "テーマのみ",
      s047: "完全なソースコード",
      s048: "データの所有権",
      s049: "Google のサーバー",
      s050: "ベンダーホスト型",
      s051: "コードの所有者はあなたです",
      s052: "価格設定",
      s053: "無料 / ワークスペース",
      s054: "ユーザーあたり $30/月",
      s055: "無料＆オープンソース",
      s056: "数分で始められます",
      s057: "テンプレートから始め、電子メール プロバイダーに接続し、AI で受信トレイの管理を開始します。",
      s058: "ドキュメントを読む",
      s059: "すべてのテンプレートを表示",
      s060: "ホスト版デモの注意",
    },
    plan: {
      faq: {
        question1: "Agent-Native Plans とは何ですか？",
        answer1:
          "Agent-Native Plans は、AI コーディングエージェント向けの無料・オープンソースのビジュアル計画ツールです。図、ワイヤーフレーム、注釈付きコード、コメントを使って実装プランをレビューしたり、完了した変更のビジュアルな振り返りを生成したりできます。",
        question2: "自分のコーディングエージェントで Plans を使うには？",
        answer2:
          "`npx @agent-native/core@latest skills add visual-plan` を実行して、計画スキルとコネクタをインストールし、お使いのクライアントで認証を済ませてください。インストールガイドでは Claude Code や Codex などのクライアントを取り上げています。`/visual-plan` を使うと、エージェントにビジュアルな実装プランを依頼できます。",
        question3:
          "エージェントは自分のコメントをもとにプランを修正できますか？",
        answer3:
          "できます。テキストにコメントを残すか、ビジュアルの特定の箇所にピン留めし、エージェントにそのフィードバックを読んで対応するよう依頼してください。エージェントはプランを更新し、レビュー用のスレッドに返信できます。これはレビュープロセスを支援するものであり、エージェントによるコード変更を自動的に止めるものではありません。",
        question4: "すでに書かれたコードのレビューに Plans を使えますか？",
        answer4:
          "使えます。`/visual-recap` にプルリクエスト、コミット、ブランチ、または差分を渡すと、その変更をビジュアルに説明してもらえます。振り返りを手がかりに、実際のコードとテストをレビューしてください。",
        question5: "プランはどこに保存され、共有できますか？",
        answer5:
          "デフォルトのインストールでは、エージェントはホスト型の Plans アプリに接続されます。新しくホストされたプランは、共有するまで非公開です。チームメイトはブラウザで共有されたプランをレビューできますが、コメントにはアカウントが必要です。セットアップガイドからローカルでの運用も選べます。",
      },
      s001: "Plans アプリのスクリーンショット",
      heroEyebrow: "Plans",
      heroTitle:
        "AI コーディングエージェントが何を作ろうとしているかを可視化する",
      heroDescription:
        "Plans は無料・オープンソースのビジュアル計画ツールです。図、ワイヤーフレーム、注釈付きコードを通じて、コーディングエージェントの進め方をレビューし、フィードバックを送り、コードの変更内容を理解できます。",
      heroCta: "ビジュアルで計画",
      useCasesHeading: "Plans でできること",
      useCasesBody:
        "実装アプローチをレビューしたり、画面案を検討したり、AI コーディングエージェントと一緒に完了した変更を理解したりできます。",
      useCase1Title: "実装前にアーキテクチャをレビューする",
      useCase1Body:
        "コーディングエージェントに、提案する機能やリファクタリングの図を作ってもらいましょう。実装が始まる前に、データフロー、依存関係、失敗しうる経路を確認できます。",
      useCase2Title: "画面案を一緒に検討する",
      useCase2Body:
        "提案された画面やユーザーフローをコーディングエージェントと一緒にレビューします。不足している状態や操作を指摘し、プランの修正を依頼できます。",
      useCase3Title: "完了したコード変更を理解する",
      useCase3Body:
        "コーディングエージェントに、プルリクエスト、コミット、ブランチのビジュアルな振り返りを依頼しましょう。挙動の変化と影響を受けたファイルを確認できます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "可視化・レビュー・議論に必要なものすべて",
      feature1Title: "アーキテクチャ図",
      feature1Body:
        "プラン内でリクエストフロー、システム間の関係、データモデルを示せます。方針が変わったら、AI コーディングエージェントに図の更新を依頼してください。",
      feature2Title: "ワイヤーフレームとプロトタイプ",
      feature2Body:
        "実装プランと合わせて、画面レイアウトやインタラクティブなプロトタイプの選択肢をレビューできます。エージェントに実装を依頼する前に、提案された画面についてフィードバックを送れます。",
      feature3Title: "注釈付きコードウォークスルー",
      feature3Body:
        "行ごとのメモと変更の説明付きでソースファイルを読めます。ファイルツリーで、提案された作業がコードベースのどこに位置づけられるかも確認できます。",
      feature4Title: "コメントと注釈",
      feature4Body:
        "テキストにコメントするか、ビジュアルの特定箇所にフィードバックをピン留めできます。質問はエージェントにもチームメイトにも直接送れます。",
      feature5Title: "ビジュアルなコード振り返り",
      feature5Body:
        "`/visual-recap` を使えば、既存のプルリクエスト、コミット、ブランチ、差分を、図と変更内容の説明付きウォークスルーに変換できます。",
      feature6Title: "共有とエクスポート",
      feature6Body:
        "チームメイトがブラウザでレビューできるようプランを共有できます。別途コピーが必要な場合は、HTML、Markdown、JSON、MDX としてエクスポートできます。",
      finalCtaHeading: "次のコーディングタスクをビジュアルにレビューする",
      finalCtaBody:
        "エージェントにプランを依頼し、細部を一緒に詰めていきましょう。",
      finalCtaButton: "ビジュアルで計画",
    },
    slides: {
      s001: "Slides テンプレートのスクリーンショット",
      heroEyebrow: "Slides",
      heroTitle: "AIエージェントでプレゼンテーションを作成",
      heroDescription:
        "Slidesは無料でオープンソースのAIプレゼンテーション作成ツールです。アイデアや参考資料からブランドに沿ったデッキを作成し、スライドは自分で編集できます。",
      heroCta: "スライドを作成",
      useCasesHeading: "Slidesでできること",
      useCasesBody:
        "ピッチを準備したり、プランを発表したり、アップデートを共有したり。資料と想定オーディエンスをAIエージェントに伝えましょう。",
      useCase1Title: "営業・ピッチ資料を作成する",
      useCase1Body:
        "製品概要を、見込み客や投資家向けのデッキに変換しましょう。話す相手に合わせてストーリーを調整できます。",
      useCase2Title: "プランや戦略を発表する",
      useCase2Body:
        "戦略資料やローンチプランをAIエージェントに渡し、方向性と次のステップを説明するスライドにまとめてもらいましょう。",
      useCase3Title: "業務アップデートを共有する",
      useCase3Body:
        "プロジェクトのメモや実績レポートを、進捗を示し、結果を説明し、注意が必要な点を強調するプレゼンテーションに変換しましょう。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "作成、編集、発表に必要なすべて",
      feature1Title: "AIプレゼンテーション生成",
      feature1Body:
        "プロンプト、ドキュメント、参考デッキから始めましょう。トピックとオーディエンスをAIエージェントに伝えれば、それを軸にプレゼンテーションを作成します。",
      feature2Title: "AIとビジュアル編集",
      feature2Body:
        "テキストを選択してAIエージェントに修正させるか、スライド上でテキスト、レイアウト、スタイルを直接自分で編集できます。",
      feature3Title: "再利用可能なブランドスタイル",
      feature3Body:
        "色、フォント、ロゴをデザインシステムとして保存しましょう。複数のデッキに適用して、プレゼンテーションをブランドに一貫させられます。",
      feature4Title: "画像とロゴ",
      feature4Body:
        "AIエージェントに画像の生成や写真の検索、会社ロゴの検索を依頼して、スライドに使用できます。",
      feature5Title: "チームコラボレーション",
      feature5Body:
        "チームメンバーとデッキを共同編集し、特定のスライドにコメントを残し、必要なときは以前のバージョンに復元できます。",
      feature6Title: "発表とエクスポート",
      feature6Body:
        "スピーカーノート付きで全画面発表したり、閲覧用リンクを共有したり、デッキをPowerPointファイルとしてエクスポートできます。",
      finalCtaHeading: "次のプレゼンテーションを始めましょう",
      finalCtaBody: "アイデア、資料、または既存のデッキを持ち込んでください。",
      finalCtaButton: "スライドを作成",
      s002: "説明する",
      s003: "生成する",
      s004: "絞り込む",
      s005: "すべてのテンプレート",
      s006Primary: "AI エージェントが作るスライド。",
      s006Secondary: "ブランドに沿って編集も自在",
      s007: "AIエージェントでブランドに沿ったプレゼンテーションを生成し、スライドは自分で編集して、どこへでもエクスポートできます。",
      s008: "試す",
      s009: "仕組み",
      s010: "必要なものすべて",
      s011: "AI が組み込まれた完全なプレゼンテーション スタジオ。",
      s012: "用意されたスライド レイアウト",
      s013: "スターター スライド テンプレートをご利用ください。独自のスライド テンプレートを作成して、後から再利用できます。",
      s014: "ビジュアル + コード編集",
      s015: "クリックしてスタイルを編集し、ダブルクリックしてテキストを表示します。完全な制御を行うには、生の HTML に切り替えます。",
      s016: "シームレスな画像生成",
      s017: "スタイルやブランド ガイドラインを参照。Gemini AI が生成した候補から選べます。",
      s018: "ロゴと画像の検索",
      s019: "Logo.dev または Brandfetch で会社のロゴを検索します。 Google ストックフォト用の画像。",
      s020: "ドラッグ＆ドロップで並べ替える",
      s021: "サイドバーのスライドを並べ替えます。ホバーアクションで複製または削除します。",
      s022: "プレゼンテーションモード",
      s023: "キーボード ナビゲーション、自動非表示コントロール、スピーカー ノートを備えた全画面表示。",
      s024: "共有とコラボレーション",
      s025: "読み取り専用のプレゼンテーション アクセス用の共有リンクを生成します。ラベル付きエントリを含む完全な元に戻す/やり直しの履歴。",
      s026: "読み取り専用アクセスでリンクを共有する",
      s027: "Cmd+Z 完全な履歴を元に戻す/やり直す",
      s028: "履歴内の任意の時点に移動します",
      s029: "会話の洗練",
      s030: "エージェントはスライドを直接編集し、UI はポーリング同期を通じて更新します。",
      s031: "「タイトルを大きくしてください」",
      s032: "「スライド 3 にグラフを追加」",
      s033: "「配色を青に変更」",
      s034: "「スライド 5 のスピーカー ノートを追加」",
      s035: "比較してみると",
      s036: "AI スライド ジェネレーター",
      s037: "ビジュアルエディター",
      s038: "はい、テンプレートにバインドされています",
      s039: "限定/なし",
      s040: "ビジュアル + コード + エージェント",
      s041: "AI世代",
      s042: "基本/なし",
      s043: "ワンショット、リジッド",
      s044: "反復的、会話的",
      s045: "画像生成",
      s046: "基本",
      s047: "カスタマイズ",
      s048: "テーマのみ",
      s049: "プロンプトのみ",
      s050: "完全なソースコード",
      s051: "価格設定",
      s052: "無料 / 座席ごと",
      s053: "定期購入",
      s054: "無料＆オープンソース",
      s055: "今すぐスライドデッキを作成",
      s056: "デザインの好みとプロンプトを選んで始めましょう。いつでも無料です。",
      s057: "ドキュメントを読む",
      s058: "すべてのテンプレートを表示",
      faq: {
        question1: "Agent-Native Slidesとは何ですか？",
        answer1:
          "Agent-Native Slidesは無料でオープンソースのAIプレゼンテーション作成ツールです。アイデアや参考資料からAIエージェントでブランドに沿ったデッキを作成し、スライドを自分で編集したり、発表したり、PowerPointにエクスポートしたりできます。",
        question2: "AIが生成した後でもスライドを編集できますか？",
        answer2:
          "はい。ビジュアルエディタでテキスト、レイアウト、スタイルを直接編集するか、AIエージェントに選択したスライドの修正を依頼できます。最初のドラフトの後も、プレゼンテーションを改善し続けられます。",
        question3:
          "既存のデッキやドキュメントからプレゼンテーションを作成できますか？",
        answer3:
          "はい。デッキやドキュメントを新しいプレゼンテーションの参考資料として添付できます。既存のデッキ自体を編集したい場合は、明示的にインポートしてください。インポートしたスライドはレイアウトの変化や画像の欠落がないか確認しましょう。",
        question4: "自分のブランドカラー、フォント、ロゴを使用できますか？",
        answer4:
          "はい。ブランドの色、タイポグラフィ、ロゴを含むデザインシステムを適用し、複数のデッキで再利用できます。参考プレゼンテーションを提供して、AIエージェントのデザイン選択の指針にすることもできます。",
        question5:
          "プレゼンテーションをPowerPointやGoogleスライドで使用できますか？",
        answer5:
          "PPTXファイルをエクスポートしてPowerPointで開けます。Googleスライドで使用するには、そこにそのファイルをインポートしてください。エディタによって表示が異なる場合があるため、エクスポート後にフォントとレイアウトを確認してください。",
      },
      howItWorksDescribe:
        "トピック、対象者、トーンを説明してください。参考用のスライドデッキを添付してください。UI または独自の AI ワークフローから始められます。",
      signInIntegration:
        "サインインすると、Webhook、MCP、または A2A 連携経由で Slides にアクセスできます。",
      signIn: "サインイン",
      tryNow: {
        step: "ステップ {{current}} / {{total}}",
        q1: "どんなスライド デッキが必要ですか？",
        q1Pitch: "投資家向けピッチ デッキ",
        q1Sales: "顧客向けの営業プレゼン",
        q1Talk: "講演や授業用の資料",
        q1Other: "その他",
        q1OtherPlaceholder: "デッキの種類を説明してください",
        q2Pitch: "会社と調達内容を教えてください",
        q2Sales: "何を、誰に売りますか？",
        q2Talk: "講演の内容と聴衆を教えてください",
        q2Other: "デッキで扱う内容は何ですか？",
        q2Detail: "メモを入力するか、ウェブサイトの URL を教えてください",
        q2Placeholder: "メモ、または https://example.com",
        q3: "参考にするスタイルを教えてください",
        q3Detail:
          "参考にしたいウェブサイトを貼り付けるか、雰囲気を選んでください",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "ウェブサイトがない場合は雰囲気を選択",
        q3VibeMinimal: "ミニマルでエディトリアル",
        q3VibeBold: "大胆でハイコントラスト",
        q3VibeWarm: "温かみのある人間味",
        q3VibeTechnical: "技術的でデータ重視",
        answerAction: "プロンプトに追加",
        composerLabel: "あなたのプロンプト",
        composerPlaceholder:
          "作りたいデッキを説明するか、上の質問に答えてください。",
        promptTip: "プロンプトのヒント",
        promptPlaceholder:
          "具体的にしてください。誰のためか、メモを貼り付けるか、参考にしたいウェブサイトのデザインを挙げてください...",
        submit: "デッキを生成",
        readyHint:
          "プロンプトの準備ができました。エージェントに送信してください。",
        promptDeck: "{{deck}}を作成してください。",
        promptSubject: "扱う内容は次のとおりです: {{subject}}",
        promptStyleSite: "{{style}} の見た目と雰囲気に合わせてください。",
        promptStyleVibe: "スタイル: {{style}}。",
        promptClose:
          "スピーカー ノート付きでデッキ全体を作成し、その後アウトラインを説明してください。",
        deckPitch: "投資家向けピッチ デッキ",
        deckSales: "顧客向けの営業プレゼン",
        deckTalk: "講演用の補助デッキ",
        designReference: "デザインの参考",
        websiteUrl: "ウェブサイトの URL",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "ウェブサイトを確認",
        crawlError:
          "このサイトを確認できませんでした。自動アクセスがブロックされている可能性があります。別の URL を試すか、デザイン資料をアップロードしてください。",
        or: "または",
        uploadDesignReference: "デザインの参考資料をアップロード",
        importDesignSystem: "デザインシステムをインポート",
        loginDesignSystems: "ログインしてデザインシステムを管理してください。",
        promptCreatePrefix: "次の種類の",
        deckTypeLabel: "デッキの種類",
        deckCapitalRaise: "資金調達",
        deckOfferingMemorandum: "オファリング・メモランダム",
        deckB2bSales: "B2B 営業提案",
        deckTeamMeeting: "チーム会議のアジェンダ",
        deckLiveTalk: "ライブ講演用補助",
        promptDeckFor: "デッキを作成してください。テーマ：",
        promptTextShouldBe: "テキストは",
        textAmountLabel: "テキスト量",
        textMinimal: "最小限に",
        textBrief: "簡潔に",
        textThorough: "詳しく",
        findingTitle: "タイトル",
        findingDescription: "説明",
        findingColors: "カラー",
        findingFonts: "フォント",
        findingPrimaryColor: "メインカラー",
        findingAccentColor: "アクセントカラー",
        findingHeadingFont: "見出しフォント",
        findingBodyFont: "本文フォント",
        styleGuidePrefix: "次のサイト向けのスタイルガイド：",
      },
    },
    chat: {
      faq: {
        question1: "Agent-Native Chat とは何ですか？",
        answer1:
          "Agent-Native Chat は開発者向けの無料でオープンソースの AI チャットアプリの土台です。保存されたスレッド、エージェントチャットインターフェース、認証、共有 actions、ライブ同期を備えています。アプリケーション固有のデータと振る舞いはあなたが追加します。",
        question2: "Chat は完成した AI アシスタントですか？",
        answer2:
          "Chat は動作する会話インターフェースとその基盤となるフレームワークを提供します。サンプルの action を含みますが、業務ワークフローやプロバイダー連携はあなた自身で実装・設定するものです。",
        question3: "チャットインターフェース以外の画面を追加できますか？",
        answer3:
          "はい。ワークフローに必要なリスト、キュー、エディタなどのビュー向けにルートとコンポーネントを追加してください。エージェントが使うのと同じ actions とアプリケーションデータに接続できます。",
        question4: "Chat には業務ツールとの連携が含まれますか？",
        answer4:
          "この最小構成のテンプレートには、特定ドメイン向けのプロバイダー連携は含まれません。アプリに必要な連携とアクセスルールを追加してください。ワークフローに合う既存の Agent-Native アプリがあれば、そちらのテンプレートの方が適した出発点になる場合があります。",
        question5: "自分の版をカスタマイズしてデプロイできますか？",
        answer5:
          "はい。CLI でコピーを作成し、actions、データ、インターフェースを追加してから、アプリケーションをデプロイしてください。環境に合わせて認証とプロバイダーアクセスを設定し、追加したワークフローをユーザーに共有する前にテストしてください。",
      },
      s001: "Chat アプリのスクリーンショット",
      heroEyebrow: "Chat",
      heroTitle: "自分だけの AI チャットアプリを作ろう",
      heroDescription:
        "耐久性のあるスレッド、認証、共有アクション、および独自のツールや画面で拡張できるエージェントを備えた、無料のオープンソースのチャット スターターです。",
      heroCta: "チャットを構築",
      heroSecondaryCta: "Chat を開く",
      useCasesHeading: "会話を実用的なアシスタントに変える",
      useCasesBody:
        "アクション、データ、画面を追加すると、エージェントが質問に答えて作業を進めることができます。",
      useCase1Title: "チームの状況を踏まえて質問に答える",
      useCase1Body:
        "アクションを通じてアプリに必要なソースを接続し、エージェントがメモ、ファイル、プロジェクトの詳細を 1 つの返信にまとめます。",
      useCase2Title: "エージェントに行動するためのツールを提供する",
      useCase2Body:
        "チャットでワークフローのプロトタイプを作成し、定義したアクションを呼び出して、エージェントが各ステップを処理する方法を調整します。",
      useCase3Title: "結果を活用できるようにする",
      useCase3Body:
        "オープン エージェントはキュー、テーブル、またはエディターで作業するため、ユーザーは同じ共有データを検査して続行できます。",
      keyFeaturesEyebrow: "主な機能",
      keyFeaturesHeading: "エージェントとそのインターフェースのための出発点",
      feature1Title: "永続的な会話",
      feature1Body:
        "付属の履歴サイドバーからスレッドを作成、再度開き、名前変更、固定、アーカイブできます。",
      feature2Title: "フルページのエージェントチャット",
      feature2Body:
        "チャット サーフェスとランタイムから始めて、独自の指示、ツール、ワークフローの準備を整えます。",
      feature3Title: "独自のサービスを接続する",
      feature3Body:
        "Granola、Linear、Drive、Notion などのツールにプロバイダー アクションと接続フローを追加します。スターターはそれらの統合をアプリに残します。",
      feature4Title: "共有アクション",
      feature4Body:
        "エージェント ツールとインターフェイスの操作を同じアクション サーフェイス上で維持します。",
      feature5Title: "ライブワークスペースの状態",
      feature5Body:
        "ユーザーとエージェントの現在のナビゲーションと選択した作業の同期を維持します。",
      feature6Title: "カスタム画面",
      feature6Body:
        "会話にキュー、エディター、またはその他のドメイン インターフェイスが必要な場合は、集中ビューを追加します。",
      finalCtaHeading: "最初のエージェントワークフローを作ろう",
      finalCtaBody:
        "コピーを作成し、ユーザーに必要な最初の action を追加しましょう。",
      finalCtaButton: "チャットを構築",
    },
  },
  skillsPage: {
    metaTitle:
      "Agent Skills - コーディングエージェント向け Visual Plan、Visual Recap、Visual Edit",
    metaDescription:
      "コーディングエージェントが視覚的な計画、PR レビュー要約、ローカルの視覚編集を使えるように、Agent-Native アプリベースのスキルをインストールします。",
    metaOgDescription:
      "ホスト、確認、カスタマイズできる Agent-Native アプリで、コーディングエージェントにスラッシュコマンドを追加します。",
    metaKeywords:
      "agent skills, visual plan, visual recap, visual edit, コーディングエージェント, Claude Code, Codex, PR レビュー, 計画, agent-native",
    heroTitle: "コーディングエージェントに新しい力を追加",
    heroBody:
      "完全にカスタマイズできる Agent-Native アプリベースのスキルをインストールします。実装前の視覚的な計画、変更後の視覚的な PR レビュー要約、ローカル UI フローの視覚編集に対応します。",
    sectionTitle: "コーディングエージェント向けアプリベーススキル",
    sectionBody:
      "ホストされた共有可能なアプリリンク、ローカルファイル、自分でホストまたはカスタマイズしたアプリを使えます。必要に応じて、エージェントには指示と対応する MCP サーフェスが渡されます。",
    ctaBody:
      "Claude Code、Codex、Cursor、Pi、OpenCode、GitHub Copilot / VS Code などのコーディングエージェントで使えます。",
    readVisualPlansDocs: "Visual Plans のドキュメントを読む",
    browseTemplates: "テンプレートを見る",
    visualPlan: {
      name: "ビジュアルプラン",
      tagline: "コードを書く前にレビュー",
      description:
        "コーディングタスクを、図、ファイルメモ、任意の UI スケッチを含む共有可能な計画に変換します。",
      feature1: "変更が入る前に実装の形を確認",
      feature2: "コメント、修正、承認、引き継ぎが可能",
      videoAriaLabel: "Visual Plan スキルのデモ動画",
    },
    visualRecap: {
      name: "ビジュアル回顧",
      tagline: "変更後にレビュー",
      description:
        "PR や git diff を、何がなぜ変わったかを示す共有可能な要約に変換します。",
      feature1: "スキーマ、API、ファイル変更を要約",
      feature2: "必要に応じて固定 PR コメントを投稿",
      videoAriaLabel: "Visual Recap スキルのデモ動画",
    },
    visualEdit: {
      name: "ビジュアル編集",
      tagline: "ローカル UI フローを編集",
      description:
        "実行中の localhost アプリを Design 内で URL ベースの画面として開き、視覚的にレビューおよび編集します。",
      feature1: "順序付き URL から複数画面フローを配置",
      feature2: "ライブのルート状態を確認、複製、調整",
      videoAriaLabel: "Visual Edit スキルのデモ動画",
    },
  },
  downloadPage: {
    metaTitle: "Agent-Native デスクトップ版をダウンロード",
    metaDescription:
      "オープンソースアプリをインストールし、Mod でカスタマイズできます。Mac、Windows、Linux 向けのデスクトップ版の配信状況をご確認ください。",
    getApp: "{{app}} を入手",
    alreadyInstalled: "Agent-Native はインストール済みですか？",
    makeMod: "自分だけの Mod を作る",
    pickModApp: "「Mod」を開き、{{app}} で「Mod を作成」を選びます。",
    pickMod: "「Mod」を開き、「Mod を作成」から対応アプリを選びます。",
    describeMod: "変更内容をエージェントに伝え、保存する前に試してみましょう。",
    openMods: "Mod を開く",
    setupApp: "{{app}} を自分好みに",
    setupIntro:
      "**新しい機能を追加**して、作業スタイルに合わせて {{app}} をカスタマイズできます。",
    recommended: "おすすめ",
    getVia: "Agent-Native で入手",
    customizeApp:
      "希望を伝えるだけで、{{app}} をカスタマイズして**機能を追加**できます。",
    appOnly: "アプリのみ",
    standardWeb: "標準版の {{app}} を開く",
    standardWebNote:
      "Agent-Native のカスタマイズツールを使わずに、ブラウザーで {{app}} を使用します。",
    appOnlyNote:
      "Agent-Native のカスタマイズツールなしで {{app}} をダウンロードします。",
    viaTitle: "Agent-Native で {{app}} を入手",
    viaSetup:
      "まず Agent-Native をインストールします。次に {{app}} を追加し、変更したい点を AI に伝えます。",
    finishSetup: "{{app}} の設定を完了",
    standard: "通常版をご希望ですか？",
    downloadFrom: "{{host}} からダウンロード",
    openListing: "{{app}} のページを開く",
    backHere: "その後、ここに戻ってください。",
    chooseInstaller: "インストーラを選択",
    openInstaller: "Agent-Native をインストール",
    continueApp: "{{app}} で続ける",
    returnHere: "{{app}} のページで「入手」を選び、インストールします。",
    openApp: "Agent-Native で {{app}} を開く",
    otherDownloads: "その他のダウンロード",
    chooseMac:
      "Mac の Apple メニューから「この Mac について」を選ぶと、チップを確認できます。",
    downloading: "Agent-Native をダウンロード中",
    mobileTitle: "パソコンで続ける",
    shareDesktop: "ダウンロードリンクを共有",
    mailApp: "メールアプリでリンクを送信",
    emailTitle: "パソコン版 Agent-Native を入手",
    emailHint:
      "メールアドレスを入力すると、パソコン用のダウンロードリンクが届きます。",
    emailSend: "リンクをメールで受け取る",
    emailSent: "受信トレイでダウンロードリンクをご確認ください。",
    emailError:
      "リンクを送信できませんでした。しばらくしてからもう一度お試しください。",
    emailBusy: "送信中…",
    emailLimit:
      "リクエストが多すぎます。しばらくしてからもう一度お試しください。",
    emailAddress: "メールアドレス",
    afterInstall: "インストール後",
    findApp: "「アプリと Mod」で {{app}} を探す",
    notAvailable: "提供なし",
    cached: "保存済みのバージョン {{version}} を表示しています。",
    getNotified: "通知を受け取る",
    title: "Agent-Native をダウンロード",
    body: "Appleシリコン搭載のMacで利用できます。Windows版またはLinux版のリリース通知を受け取るには、下のウェイティングリストに登録してください。",
    bodyWithIntel:
      "AppleシリコンまたはIntel搭載のMacで利用できます。Windows版またはLinux版のリリース通知を受け取るには、下のウェイティングリストに登録してください。",
    bodyWithLinux:
      "{{mac}}とLinuxで利用できます。Windows版のリリース通知を受け取るには、下のウェイティングリストに登録してください。",
    bodyAvailable: "{{platforms}} でご利用いただけます。",
    windowsEdgeWarning:
      "Edge でこのファイルは一般的にダウンロードされていないという警告が表示された場合は、［ダウンロード］でファイルを右クリックして［保存］を選び、［削除］の横のメニューを開いて［保持する］を選びます。",
    installWindows:
      "ダウンロードした .exe ファイルを開き、インストーラーの指示に従ってください。",
    installLinux:
      "ダウンロードした .AppImage ファイルを chmod +x で実行可能にしてから起動してください。",
    joined: "登録が完了しました。リリース時にメールでお知らせします。",
    openDesktop: "Agent-Native を開く",
    downloadInstaller: "インストーラーをダウンロード",
    downloadStarted: "ダウンロードを開始しました",
    installMac:
      "ダウンロードした .dmg ファイルを開き、Agent-Native を「アプリケーション」にドラッグして、そこから起動します。",
    downloadAgain: "うまくいきませんでしたか？もう一度ダウンロード",
    loadError: "最新のデスクトップインストーラーを読み込めませんでした。",
    mountError:
      "デスクトップのダウンロードページでワークスペース内のパスを特定できませんでした。ワークスペース管理者にアプリのマウント設定を確認してもらってください。",
    checkingRelease: "最新のデスクトップリリースを確認しています...",
    retry: "再試行",
    unavailable: "このプラットフォームではインストーラーを利用できません",
    allPlatforms: "すべてのプラットフォーム",
    stable: "安定版",
    nightly: "Nightly",
    runFromSource: "自分で構築する",
    runFromSourceBody:
      "コマンドラインから Agent-Native アプリを作成し、macOS、Windows、Linux でローカルに実行します。",
    comingSoon: "近日公開",
    platforms: {
      mac: {
        primary: "Apple Silicon 向けをダウンロード",
        primaryIntel: "Intel 向けをダウンロード",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Windows (x64) 向けをダウンロード",
        primaryArm64: "Windows (arm64) 向けをダウンロード",
      },
      linux: {
        primary: "Linux (x64) 向けをダウンロード",
        primaryArm64: "Linux (arm64) 向けをダウンロード",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "ブランド素材",
    title: "Agent-Native ロゴ",
    body: "記事、プレゼンテーション、コミュニティプロジェクト向けの公式ロゴとマークをダウンロードできます。SVG ファイルはどのサイズでも鮮明で、透明な背景に対応しています。",
    horizontal: {
      title: "横長ロゴ",
      body: "記事のヘッダー、ウェブサイト、プレゼンテーションなど、横長の配置に推奨されるロックアップです。",
    },
    symbol: {
      title: "シンボル",
      body: "単体のマークは、アバター、アプリアイコン、コンパクトな配置に使用してください。",
    },
    lightBackground: "明るい背景用",
    darkBackground: "暗い背景用",
    downloadSvg: "SVG をダウンロード",
    usage: {
      title: "ブランドの使用方法",
      clear: {
        title: "余白を保つ",
        body: "ロゴの比率を維持し、周囲に十分な余白を確保してください。",
      },
      contrast: {
        title: "コントラストを選ぶ",
        body: "明るい背景には濃色版、暗い背景には明色版を使用してください。",
      },
      original: {
        title: "オリジナル素材を使用する",
        body: "ロゴやシンボルの色変更、切り抜き、回転、変形、再配置はしないでください。",
      },
    },
  },
  legal: {
    lastUpdated: "最終更新日: {{date}}",
    resources: {
      eyebrow: "法務リソース",
      title: "Agent-Native の法務リソース",
      intro:
        "Agent-Native のホスト型アプリケーションとサービスに適用される独立した法務ポリシーです。",
      agentNative: {
        title: "Agent-Native のポリシー",
        body: "これらのページは、共通のポリシーを Agent-Native のオープンソースプロジェクトとホスト型サンプル向けに調整したものです。",
        terms: "Agent-Native 利用規約",
        privacy: "Agent-Native プライバシーポリシー",
      },
      builder: {
        title: "ホスト型サービスの追加ポリシー",
        body: "利用規約、AI 機能、プラットフォームルール、停止と削除、著作権、法執行機関からの要請に関するローカルコピーです。英語版が優先されます。",
      },
      links: {
        terms: "SaaS サービス契約",
        privacy: "プライバシーポリシー",
        acceptableUse: "許容利用ポリシー",
        aiTerms: "AI 利用規約",
        platformRules: "プラットフォームルール",
        takedown: "停止・削除・データ処理ポリシー",
        lawEnforcement: "法執行機関からの要請ポリシー",
      },
      notIncluded: {
        title: "含まれない商用条件",
        body: "Agent-Native には有料プランもエンタープライズ契約もありません。エンタープライズ SLA、サポート条件、DPA、セキュリティ補遺、プロフェッショナルサービス条件、料金などの商用資料は含まれません。",
      },
    },
    privacy: {
      eyebrow: "プライバシーポリシー",
      title: "Agent-Native ホスト型アプリケーション",
      intro:
        "このポリシーでは、Builder.io がホストされる Agent-Native アプリケーション、ホストされるテンプレート、デモ、および公式ブラウザー拡張機能を操作する際に、データを収集、使用、共有、および保持する方法について説明します。",
      scopeCards: {
        hosted: {
          title: "ホストされているアプリ",
          body: "Builder.io が Agent-Native サービスまたはホストされたテンプレートを操作する場合に適用されます。",
        },
        openSource: {
          title: "オープンソース",
          body: "MIT ライセンスのソース コード自体の使用は対象外です。",
        },
        selfHosted: {
          title: "自己ホスト型",
          body: "他の人が操作したフォーク、カスタマイズ、またはデプロイメントについては対象外です。",
        },
      },
      sections: {
        scope: "範囲",
        information: "当社が収集する情報",
        cookies: "Cookie と分析",
        clipsExtension: "Agent-Native Clips Chrome 拡張機能",
        use: "情報の使用方法",
        sharing: "共有とサードパーティ",
        chromeLimitedUse: "Chrome Web Store 限定使用",
        retention: "保存と削除",
        security: "セキュリティ",
        changes: "変更と連絡先",
      },
      paragraphs: {
        scope1:
          "Agent-Native はオープン ソースであり、ソース コードは MIT ライセンスに基づいて入手できます。このポリシーは、Builder.io が Agent-Native ユーザー向けに運用するホスト型アプリケーションおよびサービスにのみ適用されます。これは、フォーク、カスタマイズされたテンプレート、プライベート展開、自己ホスト型バージョンなど、他人によるコードの使用には適用されません。独自の展開を運用する場合は、独自のデータ慣行とプライバシー ポリシーに対して責任を負います。",
        scope2Prefix:
          "このポリシーは、Builder.io の広範なポリシーを補足することを目的としています。",
        scope2Suffix:
          "Agent-Native ホストされたアプリケーションの動作について。",
        cookies:
          "Agent-Native のドキュメントサイトとホスト型アプリケーションでは、認証とセキュリティ、言語やテーマなどの設定の保存、構成された分析技術のために必要な Cookie を使用する場合があります。ドキュメントサイトでは、デプロイで設定されている場合に Google Analytics または Google Tag Manager を読み込むことがあり、ホスト型サービスでは信頼性や機能の利用状況を測定するためにファーストパーティ分析を使用する場合があります。ホスト型アプリケーションのコンテンツを第三者広告には使用しません。Cookie はブラウザ設定で管理できますが、必要な Cookie を無効にするとサインインなどの機能が使えなくなる場合があります。",
        clips1:
          "Agent-Native Clips Chrome extension は、ブラウザベースの録画を開始し、有効になっている場合はブラウザ診断をクリップに添付するのに役立ちます。 It may collect the selected capture source, camera and microphone media you choose to include, the active tab title and URL, and authentication state needed to connect the extension to hosted Clips.",
        clips2:
          "開発者ログはオプションです。有効にすると、拡張機能は編集されたコンソール メッセージ、JavaScript 例外、および記録がアクティブなときに選択したタブからメソッド、URL、ステータス、タイミング、失敗の詳細などのフェッチ/XHR メタデータを収集できます。この拡張機能は、リクエスト本文、応答本文、Cookie、または認証ヘッダーを収集するように設計されていません。",
        clipsAnchor:
          "Chrome Web Store の開示については、このセクションを拡張プライバシー ポリシー アンカーとして使用します。",
        sharing1:
          "当社は、Agent-Native がホストするアプリケーション データを販売したり、サードパーティの広告に使用したりすることはありません。 We share data with service providers that help operate the hosted service, such as cloud infrastructure, storage, authentication, email, observability, AI, and transcription providers, when those services are needed for the feature you use.",
        sharing2:
          "インテグレーションに接続すると、ホストされているアプリは、設定およびプロバイダー独自の条件に従って、そのプロバイダーとの間でデータを送受信することがあります。 We may also disclose information when required for security, abuse prevention, legal compliance, or to protect users and the service.",
        chromeLimitedUse:
          "Agent-Native Clips Chrome extension については、Chrome extension APIs から受け取った情報の使用は、限定使用要件を含む Chrome Web Store ユーザー データ ポリシーに準拠します。この拡張機能によって収集されたブラウザー アクティビティは、広告、再販、信用度、または無関係のプロファイリングではなく、ユーザー向けの記録と診断ワークフローを提供するために使用されます。",
        retention1:
          "当社は、サービスの提供、ワークスペースの履歴の維持、義務の遵守、紛争の解決、または信頼性とセキュリティの向上に必要な限り、ホストされたアプリケーション データを保持します。 Users can delete clips, documents, resources, and other hosted app content through the relevant application controls where available.",
        retention2:
          "削除されたコンテンツは、運用上の保持スケジュールに従って削除されるまで、一定期間バックアップ、ログ、または監査レコードに残る場合があります。",
        security:
          "当社は、アクセス制御、トランスポート暗号化、監視、運用上のセキュリティ慣行など、ホストされたアプリケーション データを保護するために設計された合理的な管理上、技術上、および組織上の安全対策を講じています。どのオンライン サービスも完全なセキュリティを保証することはできないため、ユーザーは、ホストされているアプリケーションと情報を共有するつもりがない限り、記録やプロンプトに秘密や機密情報を含めないようにする必要があります。",
        changes1:
          "Agent-Native ホスト型アプリケーションの変更に応じて、このポリシーを更新する場合があります。ページの上部にある更新日は、ポリシーが最後に改訂された日を示します。",
        changes2Prefix:
          "プライバシーのリクエストや質問がある場合は、以下にリストされているサポートおよびプライバシー チャネルを通じて Builder.io までお問い合わせください。",
      },
      dataCategories: {
        account: {
          title: "アカウントとワークスペースの情報",
          body: "サインインやホストされたワークスペースの分離に使用される名前、電子メール アドレス、組織のメンバーシップ、認証識別子、アプリ設定。",
        },
        hostedContent: {
          title: "ホストされるアプリケーションのコンテンツ",
          body: "Content では、録画、トランスクリプト、ドキュメント、コメント、タスク、プロンプト、エージェントの応答、ファイル、構成など、ホストされた Agent-Native テンプレートを作成またはアップロードします。",
        },
        integrations: {
          title: "接続された統合データ",
          body: "接続することを選択したサービス (カレンダー、Slack、電子メール、ストレージ、開発者ツールなど) からのデータは、ホストされているアプリに表示されるスコープとワークフローに限定されます。",
        },
        usage: {
          title: "使用法と技術データ",
          body: "ホスト型サービスの運用、保護、改善に使用されるデバイス、ブラウザー、IP アドレス、診断ログ、ページと機能の使用状況、エラー、セキュリティ イベント。",
        },
      },
      uses: {
        provide:
          "ホストされた Agent-Native アプリケーションとそのエージェント ワークフローを提供、同期、操作します。",
        transform:
          "ホストされているアプリにコンテンツを記録、文字起こし、要約、検索、共有、または変換するように依頼する場合。",
        auth: "ユーザーを認証し、組織を管理し、アクセス制御を実施し、悪用を防止します。",
        support:
          "インシデントをデバッグし、サポートを提供し、信頼性を測定し、ホストされる製品エクスペリエンスを向上させます。",
        comply:
          "法的義務、セキュリティ義務、およびプラットフォーム上の義務を遵守します。",
      },
      links: {
        builderPrivacy: "プライバシーポリシー",
        builderPrivacyFull: "Builder.io プライバシー ポリシー",
      },
    },
    about: {
      eyebrow: "Agent-Native について",
      title: "エージェントと人のためのオープンソースアプリ",
      intro:
        "Agent-Native は、AI エージェントとユーザーインターフェースが同じアクション、データ、アプリケーション状態を共有するアプリを構築するためのオープンソースフレームワークです。",
      sections: {
        project: {
          title: "共有された実行モデル",
          body: "Agent-Native ではエージェントとインターフェースを対等なパートナーとして扱います。1つのアクションが UI コントロール、エージェントツール、HTTP エンドポイント、MCP または A2A の機能、CLI コマンド、監査可能なワークフローを支えます。共有 SQL 状態によって人とエージェントの表示が一致します。",
        },
        openSource: {
          title: "標準でオープンソース",
          body: "ソースコードは MIT ライセンスで BuilderIO/agent-native リポジトリから利用できます。実装の確認、ローカル実行、データベースやモデルプロバイダーの選択、製品への適応が可能です。ホスト型サービスは fork や自己ホストのデプロイとは別に運用されます。",
        },
        hosted: {
          title: "ホスト型と自己ホスト型",
          body: "Builder.io は agent-native.com で Agent-Native のホスト型アプリとドキュメントを運用しています。自分でアプリをデプロイし保守したいチームにも対応します。アクション契約、アクセス境界、エージェント指示、公開プロトコルはコードとドキュメントで確認できます。",
        },
        community: {
          title: "公開開発",
          body: "このプロジェクトは GitHub の issue、pull request、ドキュメント、Agent-Native コミュニティを通じて公開で開発されています。ドキュメントで設計を学び、コードで実装を確認し、ユースケースを相談したり変更に貢献したりできます。",
        },
      },
    },
    contact: {
      eyebrow: "お問い合わせ",
      title: "Agent-Native について Builder.io に連絡する",
      intro:
        "Agent-Native に関する質問、問題の報告、改善提案、安全性に関する懸念には、以下のサポート、ソース、コミュニティの窓口をご利用ください。",
      emailLabel: "support@builder.io にメールする",
      sections: {
        support: {
          title: "製品とホスト型サービスのサポート",
          body: "ホスト型アプリ、アカウントアクセス、ドキュメントの問題、解決できない動作については support@builder.io にご連絡ください。公開 URL、再現できる最小の説明、関連するリクエストや実行 ID を含めてください。パスワード、API キー、Bearer トークン、非公開の顧客データは送らないでください。",
        },
        source: {
          title: "オープンソースプロジェクトとコミュニティ",
          body: "ソースコードのバグ、機能提案、pull request、実装の議論には GitHub リポジトリをご利用ください。ほかの開発者との対話が役立つ質問には Discord が適しています。まず issue とドキュメントを検索し、メンテナーが必要な背景を把握できるようにしてください。",
        },
        security: {
          title: "セキュリティ報告",
          body: "未修正の脆弱性を公開 issue やチャットで開示しないでください。利用可能なセキュリティ窓口から Builder.io に連絡し、再現と評価に必要な情報だけを提供してください。認証情報、非公開データ、悪用手順は通常のサポート依頼に含めないでください。",
        },
        legal: {
          title: "法律とプライバシー",
          body: "プライバシーに関する質問は、サポートへ連絡する前に Agent-Native のプライバシーポリシーと Builder.io の法務リソースをご確認ください。Builder.io, Inc. の住所は 95 3rd Street, 2nd Floor, San Francisco, CA 94103, United States です。ホスト型サービスの規約と自己ホストの責任は利用規約に記載されています。",
        },
      },
    },
    terms: {
      eyebrow: "利用規約",
      title: "Agent-Native ホスト型アプリケーション",
      intro:
        "これらの規約は、Builder.io が Agent-Native ホスト型アプリケーション、ホスト型テンプレート、デモ、および公式ホスト型サービスを運用する場合に適用されます。",
      scopeCards: {
        hosted: {
          title: "ホストされているアプリ",
          body: "Builder.io によって操作される Agent-Native アプリまたはテンプレートを使用する場合に適用されます。",
        },
        openSource: {
          title: "オープンソース",
          body: "MIT ライセンスのソース コードは、オープンソース ライセンスの下で引き続き利用できます。",
        },
        selfHosted: {
          title: "自己ホスト型",
          body: "あなたまたは他の人が運用する個別の展開は、Builder.io ホスト型サービスではありません。",
        },
      },
      sections: {
        scope: "範囲と関連用語",
        hostedService: "ホスト型サービス",
        accounts: "アカウントとワークスペース",
        content: "あなたのコンテンツと権限",
        agents: "エージェント、AI 出力、および統合",
        acceptableUse: "許容される使用方法",
        openSource: "オープンソースとセルフホスティング",
        suspension: "一時停止と終了",
        disclaimers: "免責事項と責任",
        changes: "変更と連絡先",
      },
      paragraphs: {
        scope1:
          "Agent-Native はオープン ソースであり、そのソース コードは MIT ライセンスの下で入手できます。 These terms apply only to hosted applications and services operated by Builder.io for Agent-Native users. They do not govern forks, custom templates, private deployments, or self-hosted versions operated outside Builder.io.",
        scope2Prefix:
          "これらの用語は、Builder.io のより広範な内容を補足するものです",
        scope2Middle: "そしてAgent-Native",
        scope2Suffix:
          "企業または組織を代表してホストされた Agent-Native アプリを使用する場合、その組織に対してこれらの規約に同意する権限があることを表明することになります。",
        scope3:
          "Agent-Native には有料プランや有料のホスティングサブスクリプションはありません。注文書、料金、エンタープライズサポート、サービスレベル、データ処理に関する追加条項などの Builder.io の商用条件は、別途書面で合意されない限り、この提供内容には含まれません。",
        hostedService:
          "Builder.io は、ホストされた Agent-Native アプリケーション、テンプレート、デモ、共有ワークスペース、ブラウザ拡張機能、および関連するエージェント ワークフローを提供する場合があります。 The hosted service may be updated, limited, suspended, or discontinued as the product evolves.",
        accounts1:
          "あなたは、アカウント情報の正確性、アカウントでのアクティビティ、および資格情報の安全な保管について責任を負います。ホストされた Agent-Native アプリには、組織機能、招待状、共有リソース、接続された統合、およびアプリ固有のアクセス制御が含まれる場合があります。 Only invite users and connect services you are authorized to use.",
        accounts2:
          "アカウント、ワークスペース、統合、または共有リソースが侵害されているか悪用されていると思われる場合は、速やかに Builder.io サポートにご連絡ください。",
        content1:
          "あなたは、ホストされた Agent-Native アプリを作成、アップロード、記録、インポート、または接続するコンテンツの所有権を保持します。 You grant Builder.io the limited permission needed to host, process, transmit, display, transform, analyze, and store that content so the hosted app and its agent workflows can operate.",
        content2:
          "お客様は、サービスに提供するコンテンツ、録音、プロンプト、ファイル、認証情報、および接続された統合データに必要な権利と許可を取得する責任があります。",
        agents1:
          "Hosted Agent-Native apps can run AI agents, tools, automations, and provider integrations at your request. AI で生成された出力は、不完全、不正確、または特定の用途には不適切である可能性があります。 Review important outputs, actions, exports, and messages before relying on them.",
        agents2:
          "サードパーティのサービスに接続する場合、それらのサービスの使用には、引き続き独自の条件、制限、許可、およびプライバシー慣行が適用されます。",
        openSource:
          "これらの条件は、Agent-Native コードのオープンソース ライセンスを変更するものではありません。 If you download, fork, modify, or self-host Agent-Native, the MIT license and the terms you set for your own deployment govern that use. You are responsible for security, privacy, compliance, operations, and user support for deployments you operate.",
        suspensionPrefix:
          "Builder.io は、ユーザーの保護、法律の遵守、悪用の防止、セキュリティ リスクへの対処、またはサービスの運用に必要な場合、ホストされている Agent-Native サービスへのアクセスを一時停止または制限することがあります。ホストされているサービスの使用はいつでも停止できます。一部のデータは、「」で説明されているように、限られた期間バックアップ、ログ、または監査レコードに残る場合があります。",
        disclaimers1:
          "Hosted Agent-Native services are provided on an as-is and as-available basis, subject to applicable law and any separate written agreement you have with Builder.io. Builder.io は、ホストされるアプリ、統合、自動化、または AI 出力が中断されないこと、エラーがないこと、またはすべての要件を満たすことを保証しません。",
        disclaimers2Prefix:
          "法律で許可される最大限の範囲で、ホスト型 Agent-Native サービスに対する Builder.io の責任は、Builder.io の広範な規定に記載されているように制限されます。",
        disclaimers2Suffix:
          "またはお客様の使用に適用される別の書面による契約。",
        changes1:
          "Agent-Native ホスト型アプリケーションの変更に応じて、これらの規約を更新する場合があります。ページ上部の更新日は、規約が最後に改訂された日を示します。",
        changes2Prefix:
          "これらの用語に関する質問については、Builder.io のサポート チャネルを通じて Builder.io にお問い合わせください。",
      },
      hostedServicePoints: {
        create:
          "ホストされた Agent-Native ワークスペースとテンプレート アプリを作成して操作します。",
        workflows:
          "使用することを選択したエージェントのワークフロー、アクション、自動化、および統合を実行します。",
        store:
          "サービスを提供するために必要な、ホストされているアプリのコンテンツ、設定、組織データ、接続されたアカウントの状態を保存します。",
        improve:
          "ホストされた Agent-Native サービスを測定、保護、デバッグ、改善します。",
      },
      acceptableUse: {
        laws: "ホストされている Agent-Native アプリを使用して、法律違反、権利侵害、または人やシステムに危害を加えないでください。",
        bypass:
          "アクセス制御、レート制限、セキュリティ境界、またはテナントの分離をバイパスしようとしないでください。",
        malware:
          "マルウェア、認証情報の盗難資料、またはサービスを妨害することを目的としたコンテンツをアップロードしないでください。",
        spam: "このサービスをスパムの送信、無許可のスクレイピング、接続プロバイダーの悪用に使用しないでください。",
        sensitive:
          "許可されていて、アプリがその用途に適している場合を除き、ホストされているアプリに秘密や規制対象の機密データを入れないでください。",
      },
      links: {
        builderTerms: "利用規約",
        privacyPolicy: "プライバシーポリシー",
      },
    },
  },
  nav: {
    mods: "Mod",
    cli: "CLI",
    legacyApps: "旧アプリ",
    headlessApps: "画面のないアプリ",
    modStart: "クイックスタート",
    modManage: "アプリと Mod の管理",
    modPublish: "Mod の作成と公開",
    modReference: "CLI リファレンス",
    overview: "概要",
    coreArchitecture: "コアアーキテクチャ",
    dataAuthGovernance: "データ、認証、ガバナンス",
    usingYourAgent: "Agent を使う",
    agentResources: "エージェント リソース",
    integrations: "連携",
    advancedRuntime: "高度: ランタイムを拡張",
    templatesSection: "アプリ",
    gettingStarted: "はじめに",
    createWithAgent: "エージェントで作成",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "Agent-Native とは？",
    agentSurfaces: "Agent サーフェス",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "主要概念",
    agentNativeToolkit: "ツールキット",
    toolkitOverview: "概要",
    toolkitFoundations: "基盤",
    toolkitUiPrimitives: "UIプリミティブ",
    customDesignSystem: "カスタムデザインシステム",
    toolkitEditorsCanvases: "エディターとキャンバス",
    toolkitContextKnowledge: "コンテキストと知識",
    toolkitSharing: "共有",
    toolkitCollaboration: "コラボレーション",
    toolkitSettings: "設定",
    toolkitOrgTeam: "組織とチーム",
    toolkitSetupConnections: "セットアップと接続",
    toolkitCommandNavigation: "コマンドとナビゲーション",
    toolkitResources: "リソース",
    toolkitAgentUx: "エージェント体験",
    toolkitDashboard: "ダッシュボード",
    toolkitChatHistory: "チャット履歴",
    toolkitAgentPage: "エージェントページ",
    toolkitNotifications: "通知",
    toolkitHistory: "履歴",
    toolkitCommentsReview: "コメントとレビュー",
    toolkitObservability: "可観測性",
    featureKits: "機能キット",
    appChrome: "アプリの外枠",
    capabilityPackages: "Capability パッケージ",
    capabilityPackagesOverview: "概要",
    packageLifecycle: "パッケージライフサイクル",
    versioningAndStability: "バージョンと安定性",
    templatesOverview: "テンプレート",
    pureAgentApps: "自動化ファーストアプリ",
    faq: "FAQ",
    server: "サーバー",
    serverOverview: "概要",
    serverMiddleware: "ミドルウェア",
    serverPlugins: "プラグイン",
    serverRoutes: "ルート",
    client: "クライアント",
    clientOverview: "概要",
    clientDataSync: "データと同期",
    clientAgentChat: "Agent チャット",
    clientAdvanced: "高度",
    clientSyncInternals: "同期の内部",
    clientEntryPoints: "エントリーポイント",
    routing: "ルーティング",
    actions: "アクション",
    actionsPackageSection: "Actionsパッケージ",
    actionsPackageOverview: "概要",
    actionsPackageQuickstart: "クイックスタート",
    actionsPackageWhy: "なぜActionsなのか",
    actionsPackageIntegrations: "インテグレーション",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue・Nuxt",
    actionsPackageSvelte: "Svelte・SvelteKit",
    actionsPackageServers: "その他のフレームワークとサーバー",
    actionsPackageSurfaces: "CLI、MCP、AI SDK",
    actionsPackageAuthMigration: "認証と移行",
    actionsPackageBeyond: "Actionsの先へ",
    actionsOverview: "概要",
    actionsDefining: "アクションを定義する",
    actionsAccessControl: "アクセスと認可",
    actionsRunContext: "実行コンテキスト",
    actionsOtherSurfaces: "その他のサーフェス",
    actionsAdvanced: "高度な機能とレガシー",
    actionsAgentTools: "本番環境でのエージェントアクセス",
    publicAgentWeb: "公開 Agent Web",
    database: "データベース",
    databaseProviders: "データベースプロバイダー",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "国際化",
    localFileMode: "ローカルファイルモード",
    fileUploads: "ファイルアップロード",
    stagedUploads: "段階的アップロード",
    deployment: "デプロイ",
    deploymentOverview: "概要",
    deploymentProviders: "ホスティングプロバイダー",
    deploymentProduction: "本番環境と高度な設定",
    deployAnApp: "アプリをデプロイ",
    workspaceDeployment: "ワークスペースのデプロイ",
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
    deploymentOtherPlatforms: "その他のプラットフォーム",
    ssrCaching: "SSRキャッシュ",
    deploymentEnvironmentVariables: "デプロイ: 環境変数",
    updatingUiInProduction: "本番環境でのUI更新",
    environmentVariables: "環境変数",
    telemetry: "テレメトリ",
    progress: "進行状況",
    authentication: "認証",
    multiTenancy: "マルチテナンシー",
    organizationsTeamsPermissions: "組織、チーム、権限",
    administeredDeployments: "管理デプロイ",
    securityDataScoping: "セキュリティとデータスコープ",
    sharingPrivacy: "共有とプライバシー",
    trackingAnalytics: "トラッキングと分析",
    auditLog: "監査ログ",
    doctorCodeChecks: "Doctor (コードチェック)",
    observability: "可観測性",
    recorder: "レコーダー",
    observationalMemory: "観測メモリ",
    ciEvalGate: "CI 評価ゲート",
    usingYourAgentOverview: "概要",
    contextAwareness: "コンテキスト認識",
    agentMentions: "Agent メンション",
    voiceInput: "音声入力",
    dropInAgent: "Drop-in Agent の追加",
    componentApi: "コンポーネント API",
    nativeChatUi: "ネイティブチャット UI",
    agentkit: "AgentKit",
    generativeUi: "生成 UI",
    realTimeCollaboration: "リアルタイム共同編集",
    agentResourcesOverview: "エージェント リソースの概要",
    skills: "スキル",
    customAgentsTeams: "カスタム Agents とチーム",
    workspaceGovernance: "Workspace ガバナンス",
    recurringJobs: "定期ジョブ",
    automations: "自動化",
    compareFrameworks: "フレームワークを比較",
    dataPrograms: "データプログラム",
    multiAppWorkspaces: "マルチアプリ Workspaces",
    onboardingApiKeys: "オンボーディングと API キー",
    messaging: "メッセージング (Slack, Email...)",
    messagingRecipes: "メッセージング レシピ",
    messagingInternals: "メッセージングの内部",
    dispatch: "Dispatch",
    portal: "Portal",
    a2aProtocol: "A2A プロトコル",
    mcpClients: "MCP クライアント (ツール追加)",
    httpApi: "HTTP API (アクション呼び出し)",
    mcpServer: "MCP サーバー (アプリ公開)",
    externalAgents: "外部 Agents (ホスト接続)",
    externalAgentsCatalog: "外部 Agents カタログ",
    mcpApps: "MCP Apps (インライン UI)",
    webMcp: "WebMCP (ブラウザ ツール)",
    crossAppSso: "クロスアプリ SSO",
    notifications: "通知",
    automationConnectors: "ワークフローコネクタ",
    workspaceConnections: "Workspace 接続",
    creatingTemplates: "テンプレート作成",
    syncingTemplateChanges: "テンプレート変更の同期",
    writingAgentInstructions: "Agent 指示を書く",
    embeddingSdk: "埋め込み SDK",
    agentNativeCodeUi: "Agent-Native コード UI",
    harnessAgents: "Harness エージェント",
    adapters: "アダプター",
    cliAdapters: "CLI アダプター",
    processors: "インループプロセッサ",
    durableBackgroundRuns: "永続バックグラウンド実行",
    durableResume: "永続的な再開",
    blueprintInstaller: "Blueprint インストーラー",
    chat: "チャット",
    chatOverview: "概要",
    chatFeatures: "機能",
    chatAgent: "Agent との対話",
    chatIntegrations: "クロスアプリ利用",
    chatDevelopers: "開発者ガイド",
    calendar: "カレンダー",
    calendarOverview: "概要",
    calendarAgent: "Agent との対話",
    calendarFeatures: "機能",
    calendarIntegrations: "クロスアプリ利用",
    calendarDevelopers: "開発者ガイド",
    content: "コンテンツ",
    contentOverview: "概要",
    contentEditing: "執筆と整理",
    contentDatabases: "コレクションとフォーム",
    contentSync: "ローカルファイルと同期",
    contentDevelopers: "開発者ガイド",
    plans: "Plans",
    visualPlans: "ビジュアルプラン",
    planReviewWorkflow: "レビューとコメント",
    planAutomations: "イベントと自動化",
    planLocalAndDesktop: "ローカルファイルとデスクトップ",
    planDevelopers: "開発者ガイド",
    appSkills: "アプリの Skills",
    turnIntoApp: "アプリに変換",
    prVisualRecap: "PR ビジュアル回顧",
    planPluginMarketplace: "Plan プラグインとマーケットプレイス",
    slides: "スライド",
    slidesOverview: "概要",
    slidesFeatures: "機能",
    slidesAgent: "Agent との対話",
    slidesIntegrations: "クロスアプリ利用",
    slidesDevelopers: "開発者ガイド",
    analytics: "分析",
    analyticsOverview: "概要",
    analyticsDashboards: "ダッシュボードと分析",
    analyticsConnectors: "データソースの接続",
    analyticsMonitoringAndSessions: "モニタリングとセッションリプレイ",
    analyticsDevelopers: "開発者ガイド",
    mail: "メール",
    mailOverview: "概要",
    mailAgent: "Agent との対話",
    mailInbox: "受信トレイと自動化",
    mailDraftsAndQueue: "下書きと送信予約",
    mailDevelopers: "開発者ガイド",
    clips: "クリップ",
    clipsOverview: "概要",
    clipsFeatures: "機能",
    clipsAgent: "Agent との対話",
    clipsIntegrations: "クロスアプリ利用",
    clipsDevelopers: "開発者ガイド",
    clipsEmbed: "Clips を埋め込む",
    assets: "アセット",
    assetsOverview: "概要",
    assetsGeneration: "生成と調整",
    assetsPresets: "プリセット",
    assetsIntegrations: "クロスアプリ利用",
    assetsDevelopers: "開発者ガイド",
    design: "Design",
    designOverview: "概要",
    designFeatures: "機能",
    designAgent: "Agent との対話",
    designIntegrations: "クロスアプリ利用",
    designDevelopers: "開発者ガイド",
    dispatchOverview: "概要",
    dispatchFeatures: "機能",
    dispatchAgent: "Agent との対話",
    dispatchIntegrations: "クロスアプリ利用",
    dispatchDevelopers: "開発者ガイド",
    dispatchReference: "アクションとデータのリファレンス",
    forms: "フォーム",
    formsOverview: "概要",
    formsFeatures: "機能",
    formsAgent: "Agent との対話",
    formsIntegrations: "クロスアプリ利用",
    docsComponents: "Docs Components",
    formsDevelopers: "開発者ガイド",
    onThisPage: "このページの内容",
    apps: "アプリ",
    sections: "セクション",
    sourcesAndGrading: "出典と評価方法",
    license: "ライセンス",
    credits: "クレジット",
    relatedGuides: "関連ガイド",
    appReview: "{{app}} レビュー",
    relatedLinks: "関連リンク",
  },
  desktopHome: {
    title: "一人ひとりに{{word}}アプリ。",
    word: "合わせて変わる",
    intro:
      "無料のオープンソースアプリをインストールして、自分の AI エージェントやコミュニティの Mod で変えられます。",
    explore: "アプリを見る",
    heroVideo:
      "「アプリと Mod」とエージェントのチャットを並べて開いた Agent-Native Desktop",
    frictionTitle: "自分好みに。いつでも最新に。",
    frictionBody:
      "AI エージェントはコードを編集できても、セットアップやビルド、アップデートは結局あなたの仕事です。",
    onYourOwn: "自力で",
    withAgentNative: "Agent-Native なら",
    routeStart: "オープンソースアプリ",
    routeEnd: "あなた専用のアプリ",
    clone: "クローン",
    setUp: "セットアップ",
    edit: "編集",
    build: "ビルド",
    debug: "デバッグ",
    rebuild: "再ビルド",
    update: "アップデート",
    pick: "選ぶ",
    prompt: "頼む",
    use: "使う",
    appsTitle: "自由自在にカスタマイズできる無料アプリをインストール。",
    appsBody: "デザインの下書きから写真編集、コーディング、ウェブ閲覧まで。",
    benchmarksBody:
      "どれを選ぶか迷ったら、オープンソースアプリのベンチマークをここで比較できます。",
    benchmarksLink: "ベンチマークを見る",
    subscriptionTitle: "今のサブスクリプションをそのまま使う",
    subscriptionBody:
      "ChatGPT のプランで Codex を、Claude のプランで Claude Code を使えます。Agent-Native は Antigravity、Muse Code、Grok Build、OpenCode などにも対応しています。",
    changeTitle: "エージェントに変更を頼む",
    changeBody:
      "やりたいことを自分の言葉で伝えると、エージェントがアプリを直接変更します。",
    changeVideo: "チャットの依頼を受けてエージェントが {{app}} を変更する様子",
    modsTitle: "コミュニティの Mod をインストール",
    modsBody:
      "Mod は、誰かが作って共有した変更です。ワンクリックで入手でき、自分の Mod を共有することもできます。",
    browseMods: "すべての Mod を見る",
    modVideo: "{{app}} にコミュニティの Mod をインストールする様子",
    agentTitle: "ひとつのエージェントで、すべてのアプリを",
    agentBody:
      "エージェントがあるアプリから読み取り、別のアプリで作業します。コピー＆ペーストは不要です。",
    agentVideo:
      "ひとつのエージェントがあるアプリから読み取り、別のアプリで作業する様子",
    pauseFilm: "アニメーションを一時停止",
    playFilm: "アニメーションを再生",
    endTitle: "すべてのアプリを、自分のものに",
    endBody: "アプリの使い方は、人それぞれだから。",
    source: "Agent-Native Desktop は{{link}}です。",
    sourceLink: "無料のオープンソース",
  },
  speed: {
    timedApart:
      "{{app}} と {{original}} は別々のテストで計測したため、速度の評価は直接比較できません。",
    stepsOnly:
      "これらの時間は、示した手順だけを含みます。小さな差はバックグラウンドの動作による場合があります。",
    linkedTests:
      "{{shared}}は2つのテストに参加しており、これを基準に{{extra}}を{{other}}とのテストと同じ尺度に置きました。これは、それらの作業でも{{extra}}と{{shared}}の差が同じになると仮定しています。",
    separateTests:
      "{{shared}}は2つの比較に含まれています。そのグレードは{{other}}とのテストに基づいています。{{extra}}のグレードは{{shared}}との別のテストに基づいています。",
    timedVersion:
      "{{app}}の時間は{{timed}}に対するものです。このページのほとんどで対象としているバージョン{{checked}}は計測していません。",
    timedMacDocs:
      "Mac上で{{app}} {{timed}}の速度を計測しました。このページのその他の確認のほとんどはバージョン{{checked}}のドキュメントに基づいています。",
    lightroomClassicTimed:
      "速度を計測したのは、同じAdobeプランに含まれるデスクトップアプリのLightroom Classicです。新しい方のLightroomアプリは、サインイン中のアカウント自身のライブラリを開くため、計測していません。Lightroom Classicの速度のグレードは、Lightroomの総合スコアに反映されます。",
    lightroomClassicGrade:
      "darktableはC、Lightroom Classic、RawTherapee、LightCraftはDでした。写真を明るくする処理はdarktableが、書き出しはLightroom Classicが最も速く終わりました。新しいフォルダーの表示はLightroom Classicが、写真を明るくする処理はRawTherapeeが最も長くかかり、書き出しはLightCraftがずば抜けて長くかかりました。",
    designAppsTimed:
      "自分たちで作った単純な図を使い、FigCraft、OpenPencil、自社製の Agent-Native Design の所要時間を測りました。お使いのファイルでは結果が異なる場合があります。FigCraft と Design はテスト用の Mac から配信したため、アプリの読み込み時間は含みません。",
    taskAppsTimed:
      "同じMacのChromeで、3,000件のタスクを使ってSuper ProductivityとVikunjaの処理時間を測定しました。Todoistではプロジェクトごとに未完了のタスクは300件までです。",
    whiteboardAppsTimed:
      "自作のローカルテストページで、各座席表に3,240席を配置して、tldraw と Excalidraw だけをテストしました。AFFiNE は今回のテストに含まれていません。",
    drawioTimed:
      "draw.io は B 評価で、A まであとわずかでした。スコアは 89.9 点で、A は 90 点からです。1 回ずつ除いて計算したスコアは 89.79～90.15 点でした。つまり、B と A のちょうど境目です。各3,240席の座席表8枚で draw.io を Excalidraw と比較して評価しました。どちらもローカル環境でオフラインで実行し、Lucidchart は今回のテストに含めていません。Excalidraw の A 評価は tldraw と比較した別のテストの結果です。",
    noteAudioCheck:
      "AudacityのA評価は確実ではありません。ここの評価は、同じ機種の別々のMacで得たものです。12月31日に3つのアプリを1台のMacで確認したところ、AudacityはBでした（ここの92.8に対して89.0）。その確認の全5ラウンドでは無関係の文字認識処理が動いていて、平均で約1プロセッサコアを使っていました。影響は分かりません。公開している評価は変えていません。",
    noteHalfSizeRecordings:
      "Final Cut Pro、Kdenlive、FilmCraft、Shotcutは、半分のサイズの録画では開く作業とジャンプの終わりの小さな変化を見落とした可能性があるため、速度の評価は変わる可能性があります。",
    mailAppsTimed:
      "MailCraftとThunderbirdに対する速度評価は、Linuxで架空のメッセージ100,000件を用いて、その2つのアプリだけを比較したものです。MailCraftのデスクトップアプリはLinuxで測りました。Outlookはそのテストには含まれていません。",
  },
  grades: {
    noScores: "これらのアプリは、この比較ではスコアがありません。",
    seeResults: "編集結果を見る",
    notGradedWeighted:
      "未評価：{{columns}}。このスコアは、ほかの評価の加重平均です。",
    app: "アプリ",
    tableLabel: "アプリごとのグレード",
    about: "これらのグレードについて",
    notGraded: "未評価",
    howWeGrade: "評価方法",
    price: "料金",
    customization: "カスタマイズ",
    levelFullSource: "ソースコード全体",
    levelExtensions: "拡張機能",
    levelSettings: "設定",
    oneNoteImportUnavailable:
      "Agent-Native の NoteCraft では OneNote ファイルを読み込めませんでした。",
    noImport: "開く操作のみ · インポートなし",
    overallBreakdown: "{{app}} の総合評価の内訳",
    scoreBreakdown: "{{app}} の現時点のスコアの内訳",
    gradeWeight: "評価の {{n}}%",
    scoreWeight: "スコアの {{n}}%",
    importChecks: "インポートの確認 {{total}} 項目中 {{passed}} 項目に合格",
    amplitudeImport:
      "PostHog は全 10 件のイベントと 5 人のユーザーを取り込み、プロパティの確認 248 項目に合格しましたが、全 10 件で訪問者ではなくインポートツールの OS バージョンが表示されました。",
    openingCount: "{{total}} ファイル中 {{passed}} 件 · 開く操作のみ",
    otherFilesCount: "別のファイル {{total}} 件中 {{passed}} 件 · 開く操作のみ",
    fileCount: "{{total}} ファイル中 {{passed}} 件",
    dueDateCount: "{{total}} 件中 {{passed}} 件のタスクで正しい期限を維持",
    folderCopyCount:
      "フォルダのコピー {{total}} 件中 {{passed}} 件が Finder のコピーと一致",
    folderZipCount:
      "フォルダコピーとZIP操作の{{total}}件中{{passed}}件がFinderと一致",
    saveProjectCount:
      "{{total}}件中{{passed}}件のプロジェクト（保存の再現性のみ）",
    openFormatCount:
      "{{total}}件中{{passed}}件 · {{format}}ファイルを開く操作のみ",
    otherFormatCount:
      "{{total}}件中{{passed}}件の別の{{format}}ファイル（開く操作のみ）",
    themeColorCount: "{{total}}件中{{passed}}件のテーマ（保存された色のみ）",
    chatJsonCount: "{{total}}件中{{passed}}件のチャット（JSONインポートのみ）",
    blankLineCount:
      "{{total}}件中{{passed}}件のプロジェクト（空行の厳密な保存のみ）",
    skillFileCount: "{{total}}件中{{passed}}件のスキルファイル（開く操作のみ）",
    markdownTextCount:
      "{{total}}件中{{passed}}件のMarkdownファイル（テキストのみ）",
    markdownIndexCount:
      "{{total}}件中{{passed}}件のMarkdownファイル（インデックス作成のみ）",
    separateFileTest: "この別テストは総合評価やランキングには含まれません。",
    quickTake: "要点まとめ",
    bookmarkCount: "{{total}} ブックマーク中 {{passed}} 件",
    importAfterEffectsHyperFrames:
      "HyperFrames では After Effects プロジェクト（.aep）を開けません。",
    importPremiereProFilmCraft:
      "FilmCraft の Web 版は Premiere Pro プロジェクト（.prproj）に対応していません。",
    importPremiereProKdenlive:
      "Mac 版の Kdenlive は Premiere Pro プロジェクトファイル（.prproj）を直接開くことに対応していません。",
    importPremiereProShotcut:
      "このアプリでは Premiere Pro プロジェクトを開けません。",
    importCapcutFilmCraft:
      "FilmCraft の Web 版では CapCut プロジェクトを開けません。",
    importCapcutKdenlive:
      "Kdenlive では CapCut プロジェクトを編集可能なタイムラインとして開くことはできません。",
    importCapcutShotcut: "このアプリでは CapCut プロジェクトを開けません。",
    importFinalCutProKdenlive:
      "このアプリでは Final Cut Pro プロジェクトを開けません。",
    importTldrawExcalidraw: "このアプリでは tldraw ファイルを開けません。",
    importPowerpointOpenSlide:
      "このアプリでは PowerPoint ファイルを開けません。",
    importOmnigraffleExcalidraw:
      "このアプリでは OmniGraffle ファイルを開けません。",
    importOmnigraffleGraphvizOnline:
      "エディタが DOT テキストを想定しているため、このアプリでは OmniGraffle ファイルを開けません。試した 2 つの .graffle ファイルはいずれも構文エラーになりました。",
    importAbletonLiveopenDAW: "このアプリでは Ableton Live Sets を開けません。",
    importSubstance3dDesignerMaterialMaker:
      "このアプリでは Substance 3D Designer プロジェクトを開けません。",
    importAppleNotesMemos:
      "Memos では Apple Notes の Markdown ファイルをインポートできません。",
    importGmailAgentNativeMail:
      "Agent-Native Mail にはメールファイル（.eml または .mbox）を開く方法がありません。",
    importTodoistSuperProductivity:
      "Agent-Native 内の Super Productivity では、Todoist の CSV ファイルのインポートや Todoist インポーターの起動ができません。開発元の Mac アプリではタスクをインポートし、期日も保持されました。",
    importAmplitudeUmami:
      "Umami には Amplitude イベントをインポートする方法がありません。",
    notYetGraded: "まだ評価されていません",
    noLongerAvailable: "提供終了",
    doesNotApply: "該当なし",
    native: "ネイティブ形式",
    nativeNote: "{{app}}独自の形式のため、評価する対象はありません。",
    weightedOther: "{{app}}：総合評価は他の評価の加重平均です。",
    borderline: "ボーダーライン",
    borderlineNote:
      "{{column}}（{{app}}）：このグレードはボーダーラインです。1ラウンドを除くとスコアは {{low}} 〜 {{high}} です。",
    roundOmitted: "1ラウンドを除く",
    rangeTo: "〜",
  },
  reviewMods: {
    further: "{{name}} をさらにカスタマイズ",
    across: "アプリをカスタマイズ",
    agent:
      "Agent-Native では、エージェントに変更を依頼したり、コミュニティの Mod を適用したりして、{{name}} をカスタマイズできます。",
    prompt:
      "Mods で「**Make a mod**」を選び、何を変更し、どこに表示したいかをエージェントに伝えます。",
    more: "その他のモッド",
    filter: "アプリ別に Mod を絞り込む",
    modsTitle: "モッド",
    seeAllMods: "すべてのモッドを見る",
    whatAreMods: "モッドとは何ですか？",
    modIntroTarget:
      "{{name}} に**追加したい機能や変更したい点**を伝えると、Agent-Native が Mod を作成します。以下から**コミュニティの Mod をインストール**することもできます。",
    modIntroExisting:
      "Agent-Native でコミュニティの Mod を使って**機能を追加**できます。",
    modIntroPaused: "Mod は Agent-Native で動作します。",
    modIntroUnavailable:
      "{{name}} に**追加したい機能**を Agent-Native に伝えてください。以下の Mod はまだインストールできません。",
  },
  guideSections: {
    switchHeading: "{{from}}から{{apps}}へ何を引き継げますか？",
    chartScale:
      "目盛りはグラフごとに異なります。棒の高さではなく数字で比べてください。「ふだん」は、件数があった週または月の中央値です。",
    downloadMeasurements: "{{count}} 件の計測データをダウンロード（CSV）",
    publisherImage: "提供元の画像",
    appWithMod: "{{mod}} モッドを使った {{app}}",
    moreHighlightsOne: "他{{count}}件のユーザーレポートのハイライト",
    moreHighlightsOther: "他{{count}}件のユーザーレポートのハイライト",
    whatPeopleLike: "好評な点",
    whatPeopleDislike: "不評な点",
    faqs: "よくある質問",
    sourcePrefix: "出典: ",
    sourcesPrefix: "出典: ",
    sourceLink: "出典",
    performanceTitle: "パフォーマンス",
    shorterBarsFaster: "バーが短いほど速い",
    medianShorterBarsFaster: "中央値の時間 · バーが短いほど速い",
    howWeTimed: "計測方法",
    showAllTimings: "すべての測定時間を表示",
    hideTimings: "測定時間を非表示",
    speedByTask: "タスク別の速度",
    roundOne: "{{count}}ラウンド",
    roundOther: "{{count}}ラウンド",
    activeDevelopment: "活発な開発状況",
    howWeGradeDevelopment: "開発状況の評価方法",
    dataAndMethod: "データと手法",
    moreTasks: "その他のタスク",
    performanceComparison: "パフォーマンス比較",
    methodology: "検証方法",
    testSetup: "テスト環境、コード、結果",
    testDetails: "テストの詳細",
    updatedMonth: "最終更新 {{month}}",
    excelSample:
      "他の人が公開した 20 件のワークブックで評価しました。20 件のうち 2 件は、ソフトウェアライブラリが独自テスト用に保持しているサンプルファイルです。",
    univerExcel:
      "無料版では Excel ファイルを開くことも保存することもできません。開発元は有料版の一部として販売しており、アプリのメニュー内で行う方法は見つかりませんでした。",
    univerSheets:
      "無料版では、Google Sheets からダウンロードしたものを含め、Excel ファイルを開くことも保存することもできません。開発元は有料版の一部として販売しており、アプリのメニュー内で行う方法は見つかりませんでした。",
    sheetsSample:
      "この評価は Excel ワークブックを正しい内容で開けるかを対象としています。グラフ、画像、色、または変更を Google Sheets へ保存し戻すことは対象外です。",
    developmentRule:
      "オープンソースのアプリ：直近26週間（新しいアプリは開始以降）にマージされたコードを調べます。評価の60%は実際に取り込まれた作業の量で、マージされたプルリクエストと直接の変更をそれぞれ1回ずつ数えます。40%は変更があった週の数です。ボット、生成ファイル、翻訳、ごく小さな編集は数えません。クローズドソースのアプリ：提供元が2025年12月から2026年11月に発表した実質的な改善を数えます。評価の60%はその件数で、12件で満点です。40%は改善があった月の数で、6か月で満点です。記録のある修正だけの月は半分として数えます。",
    developmentLimits:
      "オープンソースでは、100行以上のコードの変更を1、10～99行の変更を0.5と数えます。1週間の上限は20です。クローズドソースでは、年1回の更新だけの場合はCより上になりません。提供を終了したアプリや何もリリースしていないアプリはFです。集計が終わっていないアプリは以前の評価のままです。",
  },
  gradePreview: {
    takeaway: {
      weekAll: "コードは毎週更新されています。",
      weekNew: "開始以来、コードは毎週更新されています。",
      weekAlmost: "コードはほぼ毎週更新されています。",
      weekMost: "コードはほとんどの週に更新されています。",
      weekHalf: "コードはおよそ半分の週に更新されています。",
      weekRare: "コードはたまにしか更新されません。",
      weekFew: "コードが更新されたのは{{total}}週のうち{{busy}}週だけです。",
      weekNone: "この{{total}}週に、数えた変更はありませんでした。",
      monthAll: "改善は毎月ありました。ふだんは月に約{{usual}}件です。",
      monthAllLeast: "改善は毎月ありました。ふだんは月に{{usual}}件以上です。",
      monthEvery: "改善は毎月ありました。",
      monthSome:
        "{{total}}か月のうち{{busy}}か月で改善がありました。改善があった月は、ふだん約{{usual}}件です。",
      monthSomeLeast:
        "{{total}}か月のうち少なくとも{{busy}}か月で改善がありました。改善があった月は、ふだん{{usual}}件以上です。",
      monthFew: "改善があったのは{{total}}か月のうち{{busy}}か月だけです。",
      monthLeast:
        "{{total}}か月のうち少なくとも{{busy}}か月で改善がありました。",
      monthGaps:
        "{{total}}か月のうち{{busy}}か月で、合わせて{{found}}件の改善が見つかりました。{{unread}}か月分は確認できなかったため、実際にはもっと多い可能性があります。",
      monthFixes: "公開されたのは修正だけで、改善はありませんでした。",
      monthNone: "この{{total}}か月に発表された改善はありませんでした。",
      monthUnread: "確認できた月には、改善は見つかりませんでした。",
    },
    week: "週ごとに数えた変更の数",
    month: "月ごとに発表された改善の数",
    weekScale: "最も高い棒：週{{count}}件",
    monthScale: "最も高い棒：月{{count}}件",
    changes: "数えた変更",
    improvements: "改善",
    notRead: "この月は確認できませんでした",
    notReadKey: "確認できなかった月",
    unread: "{{date}}：この月は確認できませんでした",
    activity: {
      fromChangeLog:
        "draw.ioは各リリースを1つのコード変更として公開するため、変更履歴にある改善を数えています。",
      shipsVsCode:
        "このアプリはMicrosoftのオープンソースエディターVS Codeをそのまま提供しているため、VS Codeでの作業を数えています。",
      fromNotes:
        "ONLYOFFICEはコードをまとめて公開するため、リリースノートにある改善を数えています。",
      pullRequests:
        "同じ期間にマージされたプルリクエスト：{{merged}}件。作成：{{opened}}件。",
      newApp:
        "このアプリは公開から26週未満のため、開始以降の丸1週間をすべて数えています。",
      fixMonths: "修正のみの月：{{months}}か月。",
      open: "数えた変更：{{changes}}件。変更があった週：{{weeks}}週中{{busy}}週。",
      closed:
        "2025年12月から2026年11月に発表された改善：{{count}}件。改善があった月：{{months}}か月。",
      closedAtLeast:
        "2025年12月から2026年11月に発表された改善：少なくとも{{count}}件。改善があった月：少なくとも{{months}}か月。",
      fixOnly: "2025年12月から2026年11月に公開されたのは修正のみです。",
      ended: "{{date}}にサービスを終了しました。",
      nothing: "2025年12月から2026年11月には何も公開されていません。",
      kept: "最近の作業の集計が終わっていないため、以前の評価のままです。",
      uncounted: "{{app}}の最近の作業はまだ集計していません。",
    },
    weekOf: "{{date}}の週：変更 {{count}} 件",
    inMonth: "{{date}}：改善 {{count}} 件",
    similarScores:
      "件数が大きく違っても、スコアが近くなることがあります。一定の量を超えると、変更や改善が増えても点数は増えません。継続して作業しているかどうかも点数に入ります。",
    weeklyChanges: "週ごとに数えた変更の数（{{from}}～{{to}}）。",
    can: "{{app}}にできること",
    half: "部分的な対応やmodは半分として数えます。",
    share:
      "評価には3件の直接報告が必要です。10件未満はサンプル数が少なく、賛否が混ざった報告は半分として数えます。",
    noFeatures: "{{app}}の機能は評価できるほど十分に確認できていません。",
    noFiles: "{{app}}のファイル評価はありません。",
    untested:
      "他のアプリは{{app}}と比較します。保存されるコピーはテストしていないため、このアプリ自体の評価はありません。",
    tested: "{{format}}ファイルでテストしました。",
    noTimes: "{{app}}の速度評価はありません。",
    separateTimes: "{{app}}の速度評価は別のテストに基づいています。",
    separateWith: "{{app}}は{{others}}と別のテストで計測されました。",
    times: "各タスクにかかった時間",
    faster: "数値が小さいほど高速です。",
    fewReports: "評価には3件の報告が必要です。",
    reports: "{{app}}についての口コミ",
    gone: "{{app}}は利用できなくなったため、総合スコアはありません。",
    goFeatures: "機能表を見る",
    goCompatibility: "ファイルテストを見る",
    goPerformance: "速度テストを見る",
    goDevelopment: "活発な開発状況を見る",
    goFeedback: "口コミを見る",
    fileTestPhotoshop:
      "{{passed}}件の公開テンプレート（全{{total}}件）がアプリ内で正しく表示され、保存後のPhotoshopでも正しく表示されました。",
    fileTestVsCode:
      "{{passed}}件の拡張機能が見つかりました（探していたのは{{total}}件）。",
    importChecksSentence: "{{passed}}件 / {{total}}件のインポートチェック。",
    openingOnlySentence: "{{passed}}件 / {{total}}件のファイル（開くのみ）。",
    fileSampleNote:
      "評価には結果が明確なファイルが10件必要です。サンプル数が少ない場合は確実性が低くなります。",
    reportPositive: "肯定的",
    reportMixed: "賛否混在",
    reportNegative: "否定的",
    feedbackShare: "{{total}}件の報告（肯定的{{pct}}%）",
    feedbackOneReport: "報告1件",
    feedbackNoReports: "公開報告はまだありません",
    borderlineRange:
      "この評価はボーダーラインです。1回分を除くと、スコアは{{low}}から{{high}}の範囲になります。",
    partlyTested: "{{done}}% を検証済み。",
    theGood: "良い点",
    theBad: "気になる点",
  },
  col: {
    overall: "総合",
    features: "機能",
    compatibility: "互換性",
    performance: "パフォーマンス",
    userFeedback: "ユーザーからの評価",
    development: "開発",
    rawSupport: "RAW 対応",
  },
  status: {
    notTested: "未テスト",
    notGraded: "未評価",
    notCompared: "未比較",
    cantTestYet: "まだテストできません",
    tooFewReports: "レポート数が不足",
    notEnoughReviews: "レビューがまだ十分にありません",
    new: "リリース直後",
    noDatedReleases: "日付付きリリースなし",
    couldntCheck: "確認できませんでした",
    doesNotApply: "該当なし",
    noLongerAvailable: "提供終了",
  },
  section: {
    interface: "アプリ",
    matrix: "機能",
    fileCompatibility: "互換性",
    performance: "パフォーマンス",
    workflows: "使い心地は？",
    prices: "料金",
    reports: "ユーザーからの評価",
    development: "開発",
    customization: "カスタマイズ",
    editorMods: "Mod",
    mods: "Mod",
    recommendation: "乗り換えるべき？",
    questions: "よくある質問",
    scoring: "評価方法",
  },
  prices: {
    heading: "料金はいくらですか？",
    free: "無料",
    freeTier: "無料プランあり",
    freeNonCommercial: "非営利目的は無料",
    freeAppHosted: "アプリは無料、ホスティングは 10 GB まで無料",
    freeAppAi: "アプリは無料、AI は有料の場合あり",
    freeServerExtra: "ソフトウェアは無料、サーバーは別料金",
    includedWithMac: "Macに付属",
    unavailable: "入手不可",
    perMonth: "月額 {{price}}",
    perYear: "年額 {{price}}",
    once: "買い切り {{price}}",
  },
  features: {
    gradedCount:
      "評価の対象は主要な {{core}} 機能です。残りの {{extra}} 機能は参考として掲載しています。",
    showAllFeatures: "{{count}} 件の機能をすべて表示",
    showAllTasks: "{{count}} 件のタスクをすべて表示",
    heading: "機能比較",
    feature: "機能",
    supported: "対応済み",
    partial: "部分対応",
    unavailable: "非対応",
    unverified: "未検証",
    withMod: "Mod 付き",
    showSummary: "概要を表示",
    seeFullReport: "すべての機能を表示",
    permalink: "この機能へのリンク",
    scroll: "すべてのアプリを表示するには表を横にスワイプしてください。",
    method: "機能の対応状況の確認方法",
    diagramTests: "図表ライブラリの結果",
    handsOn: "実機確認済み",
    source: "出典",
    mod: "Mod",
    additionalHeading: "追加機能",
    showFirstFeatures: "最初の {{limit}} 件の機能を表示",
    showFirstTasks: "最初の {{limit}} 件のタスクを表示",
  },
  psdFidelity: {
    seeAll: "{{summary}} をすべて見る",
    resultFiles: "{{count}} 件のファイルと結果",
    viewSourceFile: "元のファイルを見る",
    sample: "サンプルファイルを選択",
    psdHeading: "PSD 互換性",
    exampleScope:
      "別の例として、レイヤー付きのオメガ星雲の写真で塵の雲の色を比較します。",
    omegaName: "オメガ星雲",
    omegaSourceLabel: "Hubble プロジェクトをダウンロード",
    omegaResultText:
      "赤色露光の調整を非表示にすると、どちらのエディターでも暖色系の塵の雲が青色に変わりました。",
    omegaOriginal: "オリジナル",
    omegaPhotoCraftMac: "Mac 版 PhotoCraft",
    templateMethod:
      "テンプレートは、2つのデザインサイトから入手した無料のPhotoshopファイルです。使用したアプリはPhotoCraftのWeb版0.24.6とCompositor 1.9.5でした。各テンプレートがアプリとPhotoshopでどう見えるか比較しました。次にアプリで1か所編集し、PSDとして保存して、Photoshopで同じ編集をした結果と比較しました。スクリプトで、各編集が反映されているか確認しました。2名のAIレビュアーが、どちらのアプリが作成したか分からない状態で画像を比較しました。意見が分かれた場合は3人目が決定しました。当初は20件のテンプレートを予定していましたが、確認を通ったのは19件だけでした。1件のダウンロードは通常の100 MB制限を超えていました。他のファイルが除外された後、そのファイルを含めるために制限を250 MBに引き上げました。PhotoCraftで不合格だったテンプレートの主な問題：ファイルを開いたときに質感、光沢、陰影が欠けたり平坦になったりしたこと（3件）。3件とも、保存したコピーはPhotoshopで正しく見えました。Compositorで不合格だったテンプレートの主な問題：質感、光、陰影が欠けたり平坦になったりしたこと（7件）と、明らかに異なる色（2件）です。",
    gradeLabel:
      "PhotoCraft は比較対象の 22 ファイル中 17 ファイルで合格しました。Compositor の合格は 9 ファイルでした。その 9 ファイルのうち 5 ファイルは編集性が低下して戻りました（カラー調整が失われたり、スマートオブジェクト、シェイプ、塗りつぶしレイヤーが通常のピクセルに変換されたりしました）。これら {{total}} 件の小さなサンプルファイルは評価には含まれません。",
    soloGrade:
      "これら{{total}}件の小さなサンプルファイルは評価には含まれません。色相や彩度の変更は、Photoshopでも違って見えることがあります。",
    soloHandoff:
      "PhotoCraft で保存した全 26 件の PSD は、レイヤーを保持したまま Photoshop で再度開けました。行った編集は空のレイヤーの追加のみであるため、マスク、テキスト、フィルターの変更は結果に含まれていません。",
    handoff: "2 つの Mac アプリの比較",
    existing:
      "PhotoCraft で保存した全 26 ファイルは Photoshop で再度開けました。行った編集は空のレイヤーの追加のみです。パターンや色相・彩度の調整では色がずれる場合があります。",
    breakdown: "PSD {{total}} 件の色の違い",
    uncounted: "これらの結果には 32-bit 画像やアートボードは含まれません。",
    identical: "完全一致",
    accepted: "わずかな差",
    outside: "大きな差",
    psdGrade: "PhotoCraft · 最大差",
    compositorPsdGrade: "Compositor · 最大差",
    pass: "合格",
    fail: "不合格",
    unscored: "未比較",
    rejected: "却下",
    exact: "完全一致",
    sizeDiffers: "サイズが異なる",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "これらのファイルの確認方法",
    compareCode: "ピクセル比較コード",
    comparison:
      "PSD は見た目が正しくても、編集しにくくなっている場合があります。合格とするには、両方のエディターで画像が正しく表示され、Photoshop に戻した際にも追加したレイヤーが保持されている必要がありました。",
    compositor:
      "Compositor は 3 件の 32-bit ファイルを開けませんでした。ほとんどの変更について警告を表示し、明るさ・コントラスト、露光量、階調の反転、2 階調化のレイヤーをスキップし、トーンカーブでは目に見える効果が反映されませんでした。",
    posterScope:
      "別の例では、Compositor 2.1.1 は星雲の色を変え、都市名を切り取りました。また 1.9.5 はエクスポート時にポスターの見出しをピクセルに変換しました。都市名、マスク、切り抜き、ブラシの比較には Mac 版 PhotoCraft を使用しました。",
    sampleScope:
      "26 件のオープンソースサンプルはそれぞれ 1 つの機能を単独で検証するものであるため、大規模プロジェクトを開いた場合の挙動はわかりません。Mac 版の PhotoCraft 0.24.6 および Compositor 2.1.1 で行った編集は空のレイヤーの追加のみであり、マスク、テキスト、フィルターの変更はテストしていません。",
    exclusions:
      "3 件の 32-bit ファイルは異なる色比較が必要であり、1 件のアートボードは異なるサイズでエクスポートされたため、これら 4 件を除外しました。",
    photoshopMisses:
      "最初の PhotoCraft テストでは、パターンと Hue/Saturation でおよそ 10 ピクセルに 1 つがしきい値を超えました。残る 3 件の不一致はマスク、クリッピング、ブレンドに関するものでした。Agent-Native Desktop 0.2.2541 で Hue/Saturation ファイルを再テストしたところ、Photoshop が保存した画像と 8 段階を超えて異なるピクセルの割合は 10.25% から 2.33% に下がりました。左側の色は引き続き異なっていました。",
    omegaResult:
      "赤色露光の調整を非表示にした状態で、Photoshop と Mac 版 PhotoCraft からエクスポートしたオメガ星雲の差は、各カラーチャンネルで最大 6 段階でした。",
    thresholdKey:
      "合格または不合格の下の数値は、アプリ内または保存後に Photoshop へ戻した際のいずれか大きい方の色差を示しています。これらのサンプルは上記のアートワークとは別のものです。",
    psdMethod:
      "すべてのピクセルの赤、緑、青の値を 0 から 255 の範囲で比較しました。以下のパーセンテージは、PhotoCraft のエクスポート結果のうち、いずれかのチャンネルで 8 段階を超えて異なった領域の割合を示しています。",
    compositorCopies:
      "Compositor 2.1.1 は同じ 26 ファイルのうち 23 ファイルを開けましたが、明るさ・コントラスト、露光量、階調の反転、2 階調化のレイヤーをスキップし、トーンカーブの効果は反映されませんでした。すでに見た目が正しくないファイルのコピーは保存していません。",
    psdFile: "元の PSD",
    threshold: "PhotoCraft · 許容範囲外の領域",
    whatWeChecked: "確認した内容",
    switchHeading: "Photoshop から {{apps}} へ何を引き継げますか？",
    switchOr: "{{a}} または {{b}}",
    switchBring: "引き継ぐ内容",
    switchLead:
      "**まず影、質感、光沢を確認してください。** PhotoCraftもCompositorも、Photoshopのすべてのエフェクトを再現するわけではありません。",
    switchRowTemplates: "Photoshop テンプレート",
    switchLookedRight: "{{total}} 件中 {{passed}} 件が正しく表示",
    switchRowLayer: "テンプレート内の 1 レイヤーの移動または非表示",
    switchKeptEditable: "保持され、編集可能",
    switchKeptLessEditable: "保持されたが、編集性が低下",
    switchRow32Bit: "32-bit PSD",
    switchOpenedSmall: "小規模テストファイルを開けた",
    switchDidntOpen: "開けなかった",
    switchNoteWebSamples:
      "**ほとんどの色は一致するか、近くなります。** 小さなサンプルファイルの中には明らかに違うものもあったので、間違えられない色は必ず確認してください。 ",
    switchNoteResultsLink: "結果",
    switchNoteBackInPs:
      "**PhotoCraftで違って見えても、Photoshopに戻すと正しく見えることがあります。** ファイルを送り返す前に、Photoshopで自分の編集結果を確認してください。 ",
    switchNoteBackInPsLink: "Photoshop に戻したファイル",
    photoshopVerdict:
      "**使い慣れたレイヤーとショートカットを求めるなら PhotoCraft を選んでください。** レイヤー付き PSD を修正用に差し戻すこともできますが、先に Photoshop で確認してください。\n\nよりシンプルな作業画面を好み、通常は完成画像を納品するなら、Mac での素早い編集には Compositor を選んでください。フィルターやスクリプト処理には GIMP が向いています。\n\nクライアントが PSD のあらゆる要素を編集可能なまま必要とする場合や、チームがプラグイン、アクション、再利用可能なスマートオブジェクトのモックアップに依存している場合は、Photoshop を使い続けてください。",
    furtherReading: "参考資料",
    viewSources: "出典を表示",
    hideSources: "出典を隠す",
    voiceLabel: "両方のエディターで試した名刺モックアップ",
    voiceBody:
      "Polygonus のテストでは、PhotoCraft でファイルを保存した後も Photoshop CC 2015 で文字とスマートオブジェクトを編集できました。ただし、PhotoCraft 0.23.1 内でテキストを編集すると書式がリセットされました。",
    source0: "PhotoCraft の PSD 互換性テスト",
    source1: "PhotoCraft のプラグインと形式の未対応点",
    source2: "PhotoCraft 0.15.1 での Photoshop 再開封テスト",
    source3: "Adobe のスマートオブジェクトガイド",
    source4: "Photoshop のバッチ処理",
    source5: "Adobe のプランと価格",
  },
} satisfies PluralLocaleMessages;

export default jaJP;
