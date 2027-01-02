import type { PluralLocaleMessages } from "./en-US";
import howto from "./guides/pt-BR/howto.json";
export { default as about } from "./guides/pt-BR/app-about.json";
export { default as modBenefits } from "./guides/pt-BR/mod-benefits.json";

const ptBR = {
  alternatives: {
    intro:
      "Qual app pode substituir o que você usa hoje? Compare recursos e formatos de arquivo e veja o que mudaria no seu trabalho.",
    linkTitle: "Alternativas ao {{product}}",
    hub: "Alternativas gratuitas",
    title: "Alternativas de código aberto ao {{product}}",
    compareApps: "Comparar os apps",
    guideTitle: "Melhores alternativas gratuitas ao {{product}} em 2027",
    workflow: "O que você pode fazer",
    compare: "Comparar",
    diagram: {
      title: "Comparação entre tldraw e Excalidraw",
      test: "Compatibilidade da área de transferência",
      steps:
        "Abra um dos arquivos no editor correspondente e arraste a caixa “Triage”. As duas setas devem acompanhá-la. Copiamos as três caixas do Excalidraw para o tldraw, salvamos os dois desenhos e os reabrimos. Os três rótulos foram preservados e as duas setas acompanharam a caixa ao movê-la 130 px.",
      colors: "Cores de preenchimento",
      fix: "Os preenchimentos azul, violeta e verde ficaram cinza no tldraw. Mudamos apenas os preenchimentos no Excalidraw e repetimos a transferência. Desta vez, as três cores ficaram distintas. Se a cor indicar um status, mantenha os rótulos.",
      original: "Original no Excalidraw",
      imported: "Depois de colar no tldraw",
      retry: "Depois de mudar a paleta",
      files: "Baixar o segundo par de arquivos",
      method:
        "Teste local com Excalidraw 0.18.1 e tldraw 5.7.0, simulando a colagem no navegador. Os resultados podem variar conforme a versão.",
      download: "Baixar {{file}}",
    },
    trials: {
      granola:
        "O Meetily, o Anarlog e o Yogurt podem resumir chamadas no seu próprio computador. Grave primeiro uma chamada curta de teste e confira os nomes e as datas.",
      "wispr-flow":
        "O Hex colou no cursor e removeu os vícios de linguagem no nosso teste no Linux, e continuou funcionando offline. O Handy é ditado offline simples e o OpenWhispr adiciona limpeza e tradução. Qualquer que você escolha, diga o mesmo nome e a mesma frase em cada app e confira os nomes escritos, mesmo os que você adicionou ao vocabulário.",
      "openai-skydive":
        "No Mac, o Freefall chega mais perto do Skydive de graça. Opensky, DeskDive e LocalDive precisam de mais conferência. Qualquer que você tente, comece com algo pequeno e abra o arquivo para ter certeza de que está certo.",
      tldraw:
        "Para esboçar uma ideia em equipe, o Excalidraw oferece colaboração em tempo real com criptografia de ponta a ponta. Se quiser organizar vários diagramas em páginas separadas no mesmo arquivo, escolha o tldraw.",
      "google-docs":
        "Revise uma cópia no WordCraft com o controle de alterações. Se a equipe edita em tempo real, teste essa função antes de migrar.",
      outlook:
        "O MailCraft reúne e-mails, compromissos, contatos e tarefas em uma janela. A edição para navegador abre uma caixa de entrada de exemplo offline, para você explorar o layout sem conectar sua conta. Em um Mac, o Get cria a edição para Mac.",
      figma:
        "Abra um arquivo do Figma no OpenPencil. No FigCraft, conecte duas telas em um protótipo clicável antes de migrar uma biblioteca compartilhada.",
      "google-photos":
        "Crie um álbum no Linux x64 e confira a linha do tempo e os favoritos.",
      finder: "Abra uma pasta de fotos e alterne entre blocos e listas.",
      sibelius:
        "Escreva uma partitura curta e confira a reprodução e a notação.",
      superhuman: "Arquive uma conversa pelo teclado e encontre-a novamente.",
      "apple-notes": "Marque três notas e busque uma palavra do texto.",
      chatgpt:
        "Conecte seu modelo e compare a resposta a uma pergunta habitual.",
      arc: "Abra dois espaços de trabalho e confira as abas ao reiniciar.",
      dropbox:
        "Sincronize uma pasta de teste entre dois dispositivos e desconecte um deles.",
      pitch: "Teste um slide interativo em React na tela da apresentação.",
      typora:
        "Edite uma tabela Markdown e um bloco de código conferindo a prévia.",
      "google-chrome":
        "Teste o login e o pagamento com o bloqueio de rastreadores ativo.",
      onenote:
        "O NoteCraft guarda suas notas dentro do app, no seu computador.",
      "google-sheets":
        "Teste fórmulas e filtros. Esta versão do Univer não importa nem exporta arquivos do Excel.",
      "vs-code":
        "O VS Code (OSS) reúne o Git e o terminal na mesma janela. Procure suas extensões no Open VSX. No Mac com chip da Apple, o Lapce oferece comandos do Vim e o CodeEdit tem uma interface nativa feita em Swift.",
      warp: "Divida o terminal e teste seus atalhos nos dois painéis.",
      "claude-code":
        "Conecte um provedor de modelos e revise as diferenças de uma pequena edição.",
      manus:
        "Revise uma sessão local antes de ativar canais ou tarefas agendadas.",
      conductor:
        "Peça uma edição em um arquivo e compare a explicação com o diff do Git.",
      "dbdiagram-io":
        "Relacione duas tabelas e confira a chave estrangeira no SQL gerado.",
      tableplus:
        "Teste uma consulta somente leitura no DBeaver e confira os tipos das colunas.",
      amplitude:
        "Conecte seu projeto do PostHog Cloud e compare o funil no mesmo período.",
      omnigraffle:
        "Adicione um ramo a um grafo DOT e confira o layout automático.",
      midjourney:
        "Execute o fluxo inicial e confira os modelos e a memória necessários.",
      "final-cut-pro":
        "Edite uma entrevista com dois ângulos e confira a sincronia das falas.",
      "ableton-live":
        "Combine batida e melodia e ouça se há pausas na repetição do loop.",
      photoshop:
        "Edite uma máscara em uma cópia de um PSD com camadas. Reabra o arquivo e compare as bordas e a mesclagem.",
      illustrator:
        "Teste um logotipo com caminhos aninhados. Confira as curvas no tamanho de impressão e o ícone a 16 pixels.",
      notion:
        "Recrie um projeto com uma nota e um banco de dados. Confira os registros vinculados e as permissões da equipe.",
      capcut:
        "Edite um vídeo vertical com música. Verifique o enquadramento e a sincronia do áudio no celular.",
      gmail:
        "Mantenha sua conta do Gmail. Responda a uma conversa e confira os itens enviados nos dois clientes.",
      "google-calendar":
        "Mantenha sua conta Google. Compare a próxima reunião recorrente nos dois calendários em fusos diferentes.",
      miro: "Desenhe uma árvore de decisão em dupla. Avalie se prefere desenho livre ou um diagrama editável em texto.",
      "premiere-pro":
        "Edite uma cena com diálogo e música. Confira a sincronia a cada corte.",
      pixelmator:
        "Compare em um retrato uma edição com máscara e um ajuste de cor na foto RAW.",
      lightroom:
        "Revele uma foto RAW em contraluz. Confira as sombras e os tons de pele antes de migrar o ensaio.",
      "after-effects":
        "Recrie uma abertura curta. Confira o ritmo e a transparência sobre o vídeo de fundo.",
      indesign:
        "Monte uma página dupla com título em várias colunas. Confira quebras de linha, sangria e margens na prova.",
      acrobat:
        "Mova duas páginas em uma cópia do PDF. Teste links, seleção de texto e proteção.",
      powerpoint:
        "Recrie um slide com fontes personalizadas e um gráfico. Confira as quebras de linha na tela da apresentação.",
      excel:
        "Copie uma planilha com fórmulas. Altere um valor e compare totais, datas e arredondamentos.",
      word: "Formate um documento com títulos e tabelas. Compare fontes e quebras de página em outro computador.",
      todoist:
        "Planeje três tarefas com prazos diferentes. Cronometre uma sessão e veja o que fica para amanhã.",
      loom: "Grave um tutorial curto. Confira o texto pequeno, a qualidade do microfone e quem consegue abrir o link.",
      cursor:
        "Peça uma pequena alteração em um projeto de teste. Revise as diferenças e execute os testes antes de aceitar.",
      datagrip:
        "Use um banco de teste em modo somente leitura. Compare o resultado de uma consulta e os tipos das colunas.",
      lucidchart:
        "Desenhe uma relação de um para muitos. Escolha entre um diagrama editável, SQL e código em texto.",
      tinypng:
        "Comprima um logotipo transparente e uma foto. Compare os tamanhos e examine as bordas em tamanho real.",
      audition:
        "Grave voz com som de fundo. Use fones para identificar distorções e transições bruscas.",
      autocad:
        "Desenhe uma peça cotada e verifique unidades, dimensões e escala na impressão.",
      solidworks:
        "Modele um suporte com dois furos. Altere uma medida e verifique se as restrições se mantêm.",
      "substance-3d-painter":
        "Pinte sobre uma costura UV e confira o resultado de vários ângulos antes de pintar todo o modelo.",
      "substance-3d-designer":
        "Crie um material repetido em escalas diferentes. Verifique as emendas sob várias iluminações.",
    },
  },
  guides: {
    mods: "Mods",
    appTitle: "Use seu primeiro aplicativo de desktop",
    appIntro:
      "Experimente o FigCraft em um Mac com chip da Apple. Você pode desenhar e salvar sem conectar um provedor de IA.",
    install: "Instale o Agent-Native",
    installBody:
      "Abra o DMG, arraste o Agent-Native para Aplicativos e abra-o nessa pasta. Para pular a configuração, selecione Set up later e depois Start without an agent.",
    open: "Abra o FigCraft",
    openBody:
      "Abra Apps e mods (chamado Store em versões anteriores), procure FigCraft e escolha Get. Abra o aplicativo em My Apps, crie um arquivo e desenhe um retângulo.",
    save: "Salve e abra de novo",
    saveBody:
      "Pressione ⌘S, escolha uma pasta e confirme em Salvar. Se cancelar, pressione ⌘S de novo. Feche o arquivo e confira o desenho em File → Open.",
  },
  store: {
    howto,
    comfyResizeAlt:
      "A etapa de redimensionamento no ComfyUI ao lado da foto reduzida da borboleta",
    comfyResizeCaption:
      "O ComfyUI redimensiona a foto de uma borboleta e mostra o resultado. Nenhum modelo é usado.",
    codeServerPromoAlt:
      "Digitação de “export const dayPassFee = 15;” em pricing.ts no VS Code (OSS).",
    t3PromoAlt:
      "O T3 Code adiciona um teste ao projeto trail-log, executa os testes e mostra que os quatro passaram.",
    photocraftPromoAlt:
      "Ajustar Curves no PhotoCraft clareia toda a foto da montanha e depois restaura o brilho original.",
    figcraftPromoAlt:
      "No FigCraft, a foto do farol se expande pelo layout Pacific Light e depois seus cantos são arredondados.",
    hyperframesPromoAlt:
      "Percorrendo o projeto inicial “My first video” no HyperFrames com a linha do tempo visível.",
    opencodePromoAlt:
      "OpenCode com um pequeno projeto fictício, trail-log, aberto. Digitar @src na caixa de mensagem lista a pasta src e seus arquivos TypeScript e CSS, a lista rola e depois a caixa é limpa.",
    clipsChaptersAlt:
      "O mod Copy chapters do Clips mostra os títulos e os tempos de início de cinco capítulos.",
    clipsLoopAlt:
      "O mod Loop selection do Clips repete o trecho destacado na transcrição.",
    cliDesktop: "Agent-Native para desktop",
    cliDownload: "Baixar para {{platform}}",
    cliTitle: "Três maneiras de modificar um app",
    cliBody:
      "Escolha um mod no app para desktop e clique em Obter, execute um comando no terminal ou peça ao agente de programação para aplicá-lo com a habilidade an-mod.",
    cliSetup: "Ver o guia da habilidade e da CLI",
    cliTerminal: "Terminal",
    cliSkills: "Habilidades do agente",
    optionalMod: "Mod opcional",
    macApp: "App para Mac.",
    openCodeFiles:
      "Digite @src no OpenCode para listar os arquivos que você pode adicionar à conversa.",
    t3Tests:
      "O T3 Code informa que os quatro testes passaram após adicionar um teste de lista vazia.",
    exampleAnswer: "Resposta de exemplo.",
    fullComparison: "Ler a comparação completa",
    modsIntro:
      "Com os mods, você pode adicionar recursos ou mudar a aparência e o funcionamento do app.",
    modsDescription:
      "Encontre mods por app ou tarefa, veja o que muda e abra os mods no Agent-Native.",
    modsWhat: {
      heading: "Faça um app funcionar do seu jeito",
      intro:
        "Quer mais espaço para uma foto ou uma ferramenta nova no editor? Escolha um mod abaixo ou peça ao seu agente de IA para criar um.",
      all: "Todos",
      title: "Personalize apps de código aberto com mods",
      body: "Adicione um mod feito por outra pessoa ou descreva a mudança que você quer e peça ao seu agente para fazê-la. Você pode remover um mod quando quiser ou compartilhar o seu para que outros usem. Os mods funcionam com muitos dos apps gratuitos e de código aberto de Apps e mods.",
      developers:
        "Para desenvolvedores, é como um gerenciador de pacotes para edições no código-fonte de um app.",
      guide: "Como os mods funcionam",
      darkroomBefore:
        "Foto de um lago nas montanhas com menus acima e painéis encaixados à direita.",
      darkroomAfter:
        "A mesma foto preenche a janela, com um painel de cores e ferramentas flutuando sobre ela.",
      with: "{{app}} com o mod {{mod}}",
    },
    univerLimit:
      "Esta versão do Univer não importa nem exporta arquivos do Excel.",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "Recorte preciso",
        workflow:
          "Remova o fundo ou selecione o assunto com a detecção da Apple no macOS 14 ou posterior.",
        alt: "Recorte preciso",
      },
      "lightcraft-darkroom": {
        task: "Tema Darkroom",
        workflow:
          "Escolha Darkroom em Exibir → Aparência para ter painéis flutuantes e uma barra estreita.",
        alt: "Tema Darkroom",
      },
      "figcraft-pdf-page-order": {
        task: "Ordem das páginas do PDF",
        workflow:
          "Em Arquivo, reordene os quadros no PDF sem movê-los na tela.",
        alt: "Ordem das páginas do PDF",
      },
      "thread-notifications": {
        task: "Notificações por conversa",
        workflow:
          "Clique com o botão direito na conversa para escolher alertas, som ou silêncio só para ela.",
        alt: "Notificações por conversa",
      },
      "thread-compaction": {
        task: "Escolha o que o agente lembra",
        workflow:
          "Clique com o botão direito na conversa e escolha Compaction → Loop. Cada rodada começa com a nota da conversa. Clique no ícone de ciclo para editá-la. Todo o histórico continua visível.",
        alt: "O menu Compaction mostra Standard, Eager, Stateless e Loop, com Loop selecionado.",
      },
      captains: {
        task: "Dê uma função a cada agente",
        workflow:
          "Crie um capitão na barra lateral e descreva a tarefa. Abra o capitão para retomar a conversa ou encontrar os tópicos que ele iniciou.",
        alt: "Retratos em pixel art dos capitães acima dos tópicos no T3 Code.",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "Veja o que precisa de atenção",
        workflow:
          "Na página inicial, responda a perguntas, confira falhas e retome conversas. Escolha cartões e fundo em Customize Foyer. Inclui Fleet e Atividade ao vivo.",
        alt: "Página inicial com caixa de entrada e conversas recentes",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "Organize conversas em um quadro",
        workflow:
          "Abra Fleet ao lado da busca. Arraste cartões para agrupá-los, filtre com Live ou clique no título para abrir a conversa.",
        alt: "Seis cartões de conversa ligados a um computador",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "Acompanhe os arquivos que o agente lê e altera",
        workflow:
          "Clique no ícone de pulso na conversa. Em Touched, selecione um arquivo para ver o histórico. Ative Follow em Files para acompanhar o agente pelas pastas.",
        alt: "Três arquivos editados ao lado da conversa",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "Dê ao T3 Code um espaço compacto com visual de vidro",
        workflow:
          "Mantenha as conversas compactas em uma linha por padrão, mostre skills primeiro no menu / e arquive conversas concluídas após confirmar. Inclui Painel do espaço de trabalho e Seletor de imagens.",
        alt: "Conversa de checklist de lançamento e conversas compactas com detalhes do espaço de trabalho.",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "Reúna detalhes do espaço de trabalho e uso em um painel lateral",
        workflow:
          "Abra o painel lateral direito compacto inspirado no J3 pelo controle nativo de detalhes da conversa para ver espaço de trabalho e uso juntos. Recolha as seções que não precisar.",
        alt: "Espaço de trabalho e uso no painel lateral.",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "Pule direto entre as imagens de um grupo",
        workflow:
          "Abra um grupo de imagens no T3 Code para desktop e clique nos botões com nome abaixo da prévia para ir direto a qualquer imagem. As teclas de seta continuam funcionando.",
        alt: "Glacier.png selecionada entre Dusk.png e Sunrise.png.",
      },
      "actual-budget-check-balances": {
        task: "Confira uma exportação do YNAB antes de importar",
        workflow:
          "Escolha Import my budget → nYNAB → Check balances without importing e selecione a exportação JSON do seu plano. As contas cujo saldo informado difere das transações aparecem primeiro, marcadas como Different. Os totais incluem transações futuras, então uma diferença pode vir da data da exportação. Nada é importado até você voltar e escolher o arquivo de novo.",
        alt: "A janela Check balances mostra três contas. Everyday Card está marcada como Different e as outras duas como Matches.",
      },
      "actual-budget-find-repeats": {
        task: "Encontre pagamentos que talvez tenham sido lançados duas vezes",
        workflow:
          "Abra uma conta, limpe a busca e os filtros e escolha Find possible duplicates no menu da conta. Pagamentos ou depósitos com o mesmo favorecido, data e valor aparecem um abaixo do outro. Leia as notas antes de excluir algo, porque dois lançamentos idênticos podem ser reais. Repita a verificação depois de uma alteração.",
        alt: "Everyday Card filtrada para mostrar três pares de pagamentos iguais a um cinema, um posto de combustível e um mercado.",
      },
      "mailcraft-split-inbox": {
        task: "Experimente abas separadas na caixa de entrada de exemplo do MailCraft",
        workflow:
          "Na caixa de entrada de exemplo, abra o menu By Date e escolha Split inbox. Alterne entre Direct e Lists acima das mensagens. Pressione Esc para ver todas as mensagens de exemplo juntas novamente sem movê-las.",
        alt: "Caixa de entrada de exemplo do MailCraft na aba Direct, com mensagens de colegas e sem newsletters.",
        detailAlt:
          "A mesma caixa de entrada na aba Lists, com newsletters e avisos automáticos.",
      },
      "figcraft-swatch-pinning": {
        task: "Deixe as cores da sua marca a um clique",
        workflow:
          "Selecione uma camada e abra o seletor de cor de Fill. Clique com o botão direito em uma amostra e escolha Pin swatch. As amostras fixadas vão para o início e ganham um contorno, como as de cor azul-petróleo, índigo e vermelha daqui. Clique em qualquer amostra para aplicá-la. Para soltar uma, clique nela com o botão direito e escolha Unpin swatch.",
        alt: "Um seletor de cor com três amostras fixadas e contornadas no início da grade e o menu Pin swatch aberto.",
      },
      "figcraft-export-presets": {
        task: "Exporte um pôster em três tamanhos PNG",
        workflow:
          "Selecione Festival poster e clique em + ao lado de Export. Abra Presets e escolha PNG 1x, 2x, 3x. Você recebe três linhas, com os sufixos @2x e @3x nos tamanhos maiores. Clique em Export Festival poster. Para retirar o conjunto, escolha de novo a opção marcada, ou desfaça sua última escolha.",
        alt: "Um pôster de festival selecionado, com linhas de exportação PNG em 1x, 2x e 3x abaixo de um botão Presets fechado.",
      },
      "code-server-modern-workbench": {
        task: "Pergunte sobre uma função sem sair dela",
        workflow:
          "Destaque as linhas 24–27 de welcome.ts e pressione Cmd+K, ou Ctrl+K no Windows e no Linux. Digite sua pergunta, confira o rótulo @welcome.ts:24-27 e pressione Return. O painel Agents abre com sua pergunta já preenchida, pronta para você enviar. Esc fecha a caixa.",
        alt: "Uma caixa de pergunta acima de uma função destacada, com o rótulo @welcome.ts:24-27.",
      },
      "excalidraw-select-branch": {
        task: "Mova um ramo de um fluxograma de pipeline de lançamento",
        workflow:
          "Clique com o botão direito em Staging Build e escolha Selecionar ramificação. Staging Build, Canary 10%, Prod Release e as setas entre eles ficam selecionados juntos. Arraste o ramo para um espaço livre e o ramo Preview Deploy continua no lugar, enquanto a seta que sai de CI Checks permanece conectada. Você também pode mudar a cor da seleção, desfazer o movimento ou clicar em uma área vazia da tela para desmarcá-la.",
        alt: "Um fluxograma CI/CD Release Pipeline no Excalidraw com Staging Build, Canary 10%, Prod Release e suas setas selecionados e movidos juntos como um único ramo abaixo do ramo Preview Deploy.",
      },
      "excalidraw-insert-equation": {
        task: "Coloque a fórmula do desvio padrão em um quadro",
        workflow:
          "Abra Mais ferramentas na barra de ferramentas e escolha Equation. Substitua o exemplo na caixa LaTeX pelo texto de amostra abaixo. Quando a pré-visualização aparecer, pressione Enter. A fórmula vai para o quadro com σ, uma raiz quadrada longa e um somatório de i = 1 até N. Para fechar a caixa sem adicionar nada, clique em Cancelar.",
        alt: "Um quadro escuro do Excalidraw intitulado Population standard deviation, com a fórmula de sigma e sua raiz quadrada em tamanho grande abaixo de uma pergunta em azul sobre notas.",
      },
      "squoosh-crop-freely": {
        task: "Recorte a foto de uma montanha até a crista",
        workflow:
          "No painel Edit, clique em Crop. Arraste os cantos e as bordas da moldura para ajustá-la à crista, ou arraste por dentro para movê-la. Arrastar por fora desenha uma nova moldura. Acompanhe o tamanho exibido abaixo, como 640 × 440 px. Clique em Apply para recortar os dois lados ou pressione Escape para deixar a foto como estava. Para recuperar a foto inteira, clique em Crop de novo e depois em Reset e Apply.",
        alt: "A foto de uma montanha no Squoosh, recortada até uma parte da crista, com 640 × 440 ao lado de Crop no painel Edit.",
      },
      "photocraft-keep-the-warp": {
        task: "Substituir uma imagem deformada mantendo sua curva",
        workflow:
          "Abra o PSD, selecione o objeto inteligente deformado e escolha Substituir conteúdo. Escolha a nova imagem e ela seguirá a mesma curva. Desfazer traz a imagem antiga de volta, Refazer traz a nova. Salve o PSD e abra-o de novo: a curva continua lá. A onda deste exemplo usa uma malha de distorção de 4×2.",
        alt: "No PhotoCraft, uma nebulosa verde e dourada segue a mesma onda após Substituir conteúdo em um objeto inteligente deformado.",
        beforeAlt: "Sem o mod, a nova nebulosa na camada Sheet fica plana.",
      },
      "photocraft-smooth-brush": {
        task: "Desenhe curvas rápidas com menos cantos visíveis",
        workflow:
          "Desenhe uma curva rápida com um pincel pequeno e desfaça o traço. Repita o mesmo percurso com e sem o mod. Com o mod, as curvas ficaram mais arredondadas.",
        alt: "No PhotoCraft, um floreio cursivo preto desenhado rapidamente com um pincel pequeno no céu da foto do farol de Montara. Com o Smooth brush, a curva fica mais arredondada.",
        beforeAlt:
          "No PhotoCraft sem o Smooth brush, o mesmo floreio preto mostra cantos onde as posições do mouse se encontram.",
      },
      "photocraft-turbo": {
        task: "Abra PSDs, exporte PNGs e redimensione imagens mais rápido",
        workflow:
          "Acelere a abertura de PSDs, a composição de camadas, a exportação de PNGs e o redimensionamento bicúbico. O gráfico usa outra imagem. O Turbo reaproveita linhas de pixels idênticas, por isso padrões repetidos ganham mais velocidade do que a maioria das fotos.",
        alt: "Foto de 44 MP redimensionada no Chrome em 2,29 s no PhotoCraft e 1,06 s com o Turbo.",
        detailAlt:
          "Padrão repetido, PhotoCraft e Turbo em segundos. Abrir PSD 1,75 e 0,73, exportar PNG 2,04 e 0,53, redimensionar 2,22 e 0,51.",
        actionAlt:
          "Bicúbica selecionada em Tamanho da imagem, com proporções vinculadas em 3.840 × 2.880 pixels.",
      },
      "photocraft-check-fringes": {
        task: "Encontre halos em volta de um recorte",
        workflow:
          "Em Select and Mask, marque Check fringes em View Mode. Este recorte de uma costa informa “24 light · 0 dark halo regions”. Clique em “Light halo · 1140 px” na lista para ampliar essa borda. Desmarque Check fringes para voltar à visualização anterior. A verificação não altera nenhum pixel.",
        alt: "Select and Mask no PhotoCraft com Check fringes ativado: o recorte de uma câmera sobre um fundo escuro, áreas com halo contornadas em ciano e magenta e a lista de regiões.",
      },
      "lightcraft-focus-peaking": {
        task: "Veja quais detalhes saíram nítidos",
        workflow:
          "Abra uma foto no Loupe e escolha View → Loupe Overlay → Focus Peaking. Marcas âmbar contornam as bordas mais nítidas das árvores e os reflexos na água, enquanto as áreas mais suaves ficam sem marcas. Pressione Esc para desativá-las. A foto e as edições continuam iguais.",
        alt: "Uma foto de paisagem no LightCraft com árvores perenes refletidas em um lago e marcas de foco âmbar nas bordas das árvores e nos reflexos da água.",
      },
      "lightcraft-blink-compare": {
        task: "Alterne entre duas versões da foto de uma montanha",
        workflow:
          "Com duas fotos selecionadas, escolha View → Compare e depois View → Before/After → Blink Compare. Elas se revezam no mesmo lugar, e um rótulo indica qual está na tela, aqui “Candidate · Matterhorn.png”. Observe se a crista e as nuvens se deslocam. Pressione Esc para voltar à visualização lado a lado. A alternância não classifica nem edita nada.",
        alt: "O LightCraft mostra a foto de uma flor roxa em um único painel, com o rótulo Candidate · LC01249.JPG, acima de uma tira de miniaturas com duas versões dessa foto.",
      },
      "vectorcraft-compare-gaps": {
        task: "Encontre o único emblema fora do lugar em uma linha",
        workflow:
          "Selecione os seis emblemas da linha do meio e escolha Object → Align → Compare Gaps. Uma faixa laranja preenche o espaço largo, com o rótulo “Gap 48 px, typical 24 px”, e a barra de status o localiza no intervalo 4 de 5. Pressione Esc para remover a faixa. Suas formas e a seleção continuam como estavam.",
        alt: "Seis blocos coloridos selecionados em linha no VectorCraft, com uma faixa laranja em um espaço largo e o rótulo Gap 48 px, typical 24 px.",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "Pegue bordas de meio pixel antes de exportar um PNG",
        workflow:
          "Sem nada selecionado, escolha File → Export → Flag Fractional Edges para verificar o desenho inteiro. Aqui a barra de status informa “3 objects have fractional edges at 1x”. Passe o cursor sobre ela para ver a lista. Os rótulos descrevem cada problema, como “Cafe: left, right 0.5 px”. Nada sai do lugar. Pressione Esc para limpar as marcas.",
        alt: "Três linhas de selos coloridos com ícones no VectorCraft, três deles com contornos laranja tracejados e rótulos indicando as bordas fracionárias.",
      },
      "squoosh-presets": {
        task: "Reduza o tamanho de uma foto para o banner de um site",
        workflow:
          "Abra uma foto e escolha Web hero no menu ao lado de Compress. O Squoosh muda para AVIF com qualidade 48, e esta foto de um farol de 2,85 MB cai para 212 kB. Avatar usa WebP com qualidade 80 e chega a 406 kB. Arraste o divisor sobre as árvores para comparar os detalhes. Se você mover o controle Quality, o menu muda para Custom.",
        alt: "Uma foto de um panda-vermelho no Squoosh com a receita Web hero selecionada, AVIF com qualidade 48 e um arquivo 82% menor que o original.",
      },
      "openpencil-preview-breakpoints": {
        task: "Veja como uma página de loja fica no celular",
        workflow:
          "Selecione a moldura que contém a página e escolha View → Preview breakpoints. A página da loja aparece em 390, 768 e 1280 pixels. Seus quatro produtos dividem uma única linha no computador, formam duas linhas no tablet e ficam empilhados em uma coluna no celular. Confira os botões Add to bag em cada largura e depois pressione Escape para voltar à edição.",
        alt: "Uma página de checkout exibida lado a lado nas larguras de celular, tablet e computador: 390, 768 e 1280 pixels.",
      },
      "excalidraw-code-window": {
        task: "Mostre uma função ao lado do seu diagrama",
        workflow:
          "Clique no botão de janela de código na barra de ferramentas. Uma janela escura com código de exemplo aparece em um espaço livre da tela, aqui abaixo de Auth Middleware no diagrama API Request Pipeline. Clique duas vezes no código, selecione tudo e substitua pela sua própria função, como verifyToken. Pressione Escape para terminar e ver as cores de sintaxe. Para remover a janela, selecione-a e pressione Delete.",
        alt: "Um diagrama API Request Pipeline no Excalidraw mostrando Client Request, Rate Limiter, Auth Middleware e Orders API acima de uma janela de código escura em TypeScript com a função verifyToken.",
      },
      "photocraft-history-wipe": {
        task: "Compare uma edição com a foto original",
        workflow:
          "Abra o painel History. A lista no topo começa no instantâneo de quando você abriu o arquivo. Clique em Pin Wipe. O lado esquerdo mostra o pôster original em azul-petróleo e amarelo, e o lado direito o mostra em preto e branco. Arraste a alça sobre o título para comparar as letras. Pressione Escape para fechar a comparação e manter suas edições.",
        alt: "Um pôster de filme de surfe no PhotoCraft, dividido por um separador: o original em azul-petróleo e amarelo à esquerda e a edição em preto e branco à direita.",
      },
      "excalidraw-slides": {
        task: "Apresente um lançamento de produto a partir do seu quadro branco",
        workflow:
          "Desenhe uma moldura em volta de cada parte da tela que você quer mostrar. Escolha Present frames no menu, ou pressione Alt+P (Option+P no Mac), e passe de uma moldura para outra com as teclas de seta ou as setas do canto. Esta apresentação de lançamento tem três molduras, indo de Q2 Launch Roadmap e Release Architecture até Rollout Gates em 3 / 3. Para começar em um slide específico, selecione antes a moldura dele. Pressione Escape para voltar à tela.",
        alt: "O terceiro de três quadros de apresentação mostra Rollout Gates com as etapas 10% Canary, 50% Cohort e 100% GA e o contador 3 / 3 no canto.",
      },
      "photocraft-darkroom": {
        task: "Foque nas cores de uma foto",
        workflow:
          "Em Darkroom Layout, use a própria fotografia para avaliar um ajuste de cor. Escolha um intervalo em Color & Tone e mova o controle de saturação aos poucos. Observe as sombras da montanha e o céu para que um azul mais intenso não apague os detalhes das rochas.",
        alt: "Um lago de montanha ocupa a tela do PhotoCraft entre os painéis Layers e Color Adjustments.",
      },
      "appflowy-export-markdown": {
        task: "Exporte uma pasta de notas como Markdown",
        workflow:
          "Abra o menu ao lado de uma página ou espaço e escolha Export Markdown. Escolha um destino para a nova pasta e abra um dos arquivos em um editor de texto para verificar títulos, listas e blocos de código. Para todo o espaço de trabalho, comece em Settings em Manage data. Os bancos de dados e anexos ficam no AppFlowy.",
        alt: "O comando Export Markdown ao lado de um plano de lançamento com uma lista de verificação e uma tabela.",
        detailAlt:
          "Ao lado da árvore de arquivos Markdown, Release plan.md mostra a lista de verificação, a tabela de implantação e o bloco de código exportados.",
        link: "Usuários do AppFlowy sobre exportar uma coleção de notas",
      },
      "dbeaver-copy-mermaid": {
        task: "Copie um diagrama de banco de dados em um README",
        workflow:
          "Selecione as tabelas relacionadas no navegador de banco de dados do DBeaver, clique com o botão direito e escolha Copy Mermaid. Compare o diagrama com o Markdown gerado antes de colar no seu README. Quando uma coluna mudar, você pode editar o diagrama como texto ao lado do código.",
        alt: "Equipes, projetos e marcos conectados por chaves estrangeiras ao lado do código-fonte Mermaid.",
        detailAlt:
          "O DBeaver mostra o diagrama de clientes, pedidos e recibos ao lado do código Mermaid e confirma a cópia para a área de transferência.",
        link: "Um pedido de diagramas Mermaid no DBeaver",
      },
      "excalidraw-highlight-words": {
        task: "Destaque parte de um parágrafo",
        workflow:
          "Clique duas vezes em uma caixa de texto e selecione apenas as palavras que você quer marcar, como “before Friday deploy” ou “Session Cache”. Escolha uma cor em Highlight no painel esquerdo. Se o prazo mudar, edite a frase no mesmo lugar. Clique dentro de um destaque para mudar ou remover a cor sem mover o resto do parágrafo.",
        alt: "Em um diagrama Auth & Session Architecture no Excalidraw, as palavras “before Friday deploy” estão destacadas em amarelo e “Session Cache” em verde dentro de uma mesma nota.",
        link: "Por que usuários do Excalidraw queriam destaque por palavra",
      },
      "excalidraw-run-diagram": {
        task: "Acompanhar o envio de uma foto passo a passo",
        workflow:
          "Clique em Originals e pressione o botão de reprodução que aparece ao lado. Um pulso percorre as setas, se divide em Upload topic e chega a Gallery e Photo index. Arraste a ponta da seta de Gallery para Review e pressione o botão de novo. Desta vez, o pulso chega a Review em vez de Gallery. Pressione Escape para parar antes do fim.",
        alt: "No Excalidraw, um diagrama de envio de fotos é executado passo a passo. Uma seta é arrastada de Gallery para Review, e o diagrama roda de novo pelo novo caminho.",
      },
      "excalidraw-paste-table": {
        task: "Cole células de planilha como tabela",
        workflow:
          "Copie um intervalo de uma planilha, incluindo a linha de cabeçalho. Cole na tela do Excalidraw e escolha Table na caixa de diálogo de colagem. Aqui, a tabela colada lista o responsável, a latência e o status de lançamento de cada serviço sob API Release Readiness. Para alterar um valor, clique duas vezes na célula e pressione Enter para editar o texto.",
        alt: "Um quadro API Release Readiness no Excalidraw com uma tabela colada listando Service, Owner, Latency e Status para Auth API, Billing Worker, Search Index e Webhook Queue.",
        detailAlt:
          "Um detalhe aproximado da tabela API Release Readiness colada na tela do Excalidraw mostrando Service, Owner, Latency e Status para Auth API, Billing Worker, Search Index e Webhook Queue.",
        link: "O pedido da comunidade do Excalidraw por tabelas editáveis",
      },
      "figcraft-compare-gaps": {
        task: "Meça os espaços entre os cartões",
        workflow:
          "Selecione uma linha de camadas irmãs ou a moldura ao redor delas e escolha View → Compare gaps. Leia as distâncias entre cartões vizinhos. Aqui o último espaço tem 36 pixels enquanto os outros têm 24, então você vê exatamente onde a linha perde o ritmo.",
        alt: "Quatro cartões de produto com espaços de 24, 24 e 36 pixels e a última distância marcada em vermelho.",
      },
      "figcraft-merge-shades": {
        task: "Consolide cores quase idênticas",
        workflow:
          "Selecione a moldura que você quer limpar e escolha Edit → Merge shades. O FigCraft agrupa cores semelhantes e sugere o tom mais comum em cada grupo. Escolha outra amostra se o seu sistema de design especificar uma e revise os grupos antes de mesclar.",
        alt: "Um painel financeiro com grupos de amostras cinzentas, roxas e verdes semelhantes no painel Merge shades.",
        link: "Como designers do Figma lidam com cores quase idênticas",
      },
      "figcraft-explode-layers": {
        task: "Selecionar uma camada escondida atrás de outra",
        workflow:
          "Incline o quadro atual e separe as camadas. Selecione a camada que aparece no espaço entre elas. O documento permanece intacto.",
        beforeAlt: "As camadas se sobrepõem na vista plana do quadro.",
        alt: "O mesmo quadro inclinado em 3D com espaço entre as camadas.",
      },
      "figcraft-simulate-colorblindness": {
        task: "Verificar se há cores que se confundem em uma página",
        workflow:
          "Abra View → Color vision e escolha Deuteranopia. Compare o botão e as fotos com o original. Se algo só se destaca pela cor, adicione um rótulo ou um ícone. Volte para Normal para conferir a paleta original.",
        alt: "Uma página de viagens na prévia de Deuteranopia, com o botão vermelho e as flores vermelhas em tom oliva.",
        beforeAlt:
          "A mesma página de viagens no modo Normal, com um botão vermelho, um céu rosa no deserto e flores vermelhas e amarelas.",
        link: "Ferramentas de visão de cores usadas por designers do Figma",
      },
      "figcraft-stress-test-text": {
        task: "Teste os rótulos dos botões antes da tradução",
        workflow:
          "Selecione uma moldura e escolha Text → Stress test text. Uma cópia temporária aparece ao lado do original com rótulos cerca de 35% mais longos. Compare os dois botões de pedido e procure letras cortadas ou uma segunda linha antes de decidir quanto espaço deixar.",
        alt: "Uma tela de pedido de café ao lado de uma versão mais longa com acentos cujo título e texto do botão não cabem mais.",
        link: "Como equipes de design verificam layouts em vários idiomas",
      },
      "zed-test-screenshot": {
        requires:
          "Somente para Mac com chip da Apple. Requer as Command Line Tools da Apple, Rust, CMake, Node.js 22.18 ou mais recente e 16 GB livres. A primeira instalação pode levar 20 minutos. Os logins e as chaves de IA são salvos sem criptografia. Feito a partir do código-fonte do Zed. Sem vínculo com o Zed.",
        task: "Ver o que um teste de captura encontrou",
        workflow:
          "Em um projeto com Playwright e capturas de referência salvas, clique no triângulo ao lado de um teste. Se a página mudou, a imagem aparece abaixo da linha que falhou. Arraste sobre ela para comparar ou mostre só os pixels alterados. Corrija a página e rode o teste de novo para a imagem sumir.",
        beforeAlt:
          "Um arquivo de teste no Zed com a imagem de uma loja de luminárias abaixo da linha que falhou. O botão Buy now aparece no lado esperado e falta no lado obtido.",
        alt: "O mesmo teste só com os pixels alterados. A forma do botão Buy now que falta se destaca em vermelho.",
        clipNote: "O vídeo está acelerado.",
      },
      "ghostty-tag-agent": {
        requires:
          "Somente para Mac com chip da Apple. Requer Xcode 26 com a toolchain do Metal, Zig 0.17.0, gettext, Node.js 22.18 ou mais recente, 3 GB livres e Claude Code ou Codex com login feito.",
        task: "Mudar um comando sugerido",
        workflow:
          "Na linha de comando vazia, digite @claude ou @codex e pergunte sobre o erro. O agente explica o que aconteceu e deixa um comando na linha. Pressione Command-R para pedir uma mudança. Nada é executado até você pressionar Return.",
        alt: "O terminal mostra que a porta 3000 está reservada. O Claude colocou PORT=3001 npm run dev na linha de comando, com uma breve explicação abaixo.",
      },
      "ghostty-toggle-tabs": {
        task: "Volte para a última guia ativa do terminal",
        workflow:
          "Com o Agent-Native aberto e o acesso de Acessibilidade do macOS ativado, visite duas guias em uma janela do Ghostty. Pressione ⌘B para voltar à guia anterior, mesmo enquanto um fluxo de logs estiver em execução. Pressione novamente para voltar ao seu shell. ⌘9 continua selecionando a guia mais à direita.",
        alt: "O shell da guia 9 está ativo novamente e os logs continuam abertos na guia 2.",
        beforeAlt:
          "Na mesma janela do Ghostty, a guia 2 mostra os logs em tempo real e a guia 9 contém o shell.",
        link: "O pedido do Ghostty por um atalho para a última guia ativa",
      },
      "opendaw-strip-silence": {
        task: "Remova o silêncio entre frases vocais",
        workflow:
          "Clique com o botão direito em uma região de áudio e escolha Strip silence. Verifique os espaços sombreados antes de aplicar a edição. Diminua Threshold para manter uma sílaba suave, aumente Min gap para preservar uma respiração curta e ajuste Fade para suavizar os cortes. As frases restantes ficam no tempo com as outras faixas.",
        alt: "No openDAW, seis clipes separados de voz principal aparecem acima das faixas contínuas de vocais de apoio, piano elétrico, baixo e bateria.",
        detailAlt:
          "Uma forma de onda vocal dividida em seis frases com controles de threshold, gap e fade.",
        link: "Como usuários do Ableton cortam pausas de clipes gravados",
      },
      "openpencil-merge-shades": {
        task: "Unifique tons quase iguais nas formas selecionadas",
        workflow:
          "Selecione as formas e escolha Edit → Merge shades. O OpenPencil compara preenchimentos e traços sólidos visíveis e usa o tom mais frequente em cada grupo. Se uma diferença sutil era intencional, desfaça a mesclagem em uma etapa.",
        alt: "Os seis fundos de ícones selecionados no OpenPencil agora têm o mesmo preenchimento cinza (#404040).",
        detailAlt:
          "Três amostras Harbor blue selecionadas no OpenPencil, unificadas em um só preenchimento 2563EB.",
        link: "Uma discussão no Figma sobre limpar cores semelhantes",
      },
      "openpencil-remap-fonts": {
        task: "Substitua fontes e mapeie pesos faltantes",
        workflow:
          "Escolha Text → Remap fonts e defina o escopo para a seleção ou para a página inteira. Escolha a nova fonte e verifique os mapeamentos de peso. Se faltar Semibold, tente Medium nessa linha e mantenha Bold para os títulos. Revise a contagem de camadas afetadas antes de aplicar.",
        alt: "Um mapeamento de fonte de Inter para IBM Plex Sans com Semibold mapeado para Medium em doze camadas.",
        link: "Como usuários do Figma substituem fontes em um design",
      },
      "openpencil-simulate-colorblindness": {
        task: "Pré-visualize um design com outra visão de cores",
        workflow:
          "Escolha View → Color vision → Deuteranopia e observe as partes do seu design que só se diferenciam pela cor. Vermelhos e verdes podem virar tons parecidos de oliva e marrom. Teste também Protanopia e Tritanopia e depois escolha Normal para recuperar as cores. A pré-visualização não altera os preenchimentos nem os traços do documento.",
        alt: "As duas linhas de pedidos mensais ficam quase iguais na simulação de deuteranopia.",
        beforeAlt:
          "O menu Color vision ao lado de um gráfico mensal de pedidos com séries vermelhas e verdes.",
        link: "Uma discussão sobre pré-visualizações de visão de cores no design",
      },
      "vscode-agent-workbench": {
        intro:
          "Deixe o chat ao lado do código e veja as sessões dos agentes em uma janela própria. O visual foi feito para temas escuros. Em temas claros e de alto contraste, aparece o visual padrão do VS Code.",
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, Git e 12 GB livres. Para usar o chat, você precisa do seu próprio agente, e a maioria exige login. Antes de usar Start Over ou editar uma mensagem anterior, faça commit do seu trabalho: o VS Code pode desfazer as alterações do agente nos arquivos, junto com tudo o que você mudou neles depois. Para atualizar, feche o My Code, execute npx an-mod@latest remove vscode-agent-workbench --repo vscode e depois execute o comando de instalação de novo.",
        task: "Perguntar sobre o código que você está lendo",
        workflow:
          "Pressione Command-I para abrir o chat. Selecione um trecho de código e pressione Command-L para anexá-lo. Pressione Command-E para alternar entre o editor e a janela Agents. O projeto mostrado é fictício.",
        alt: "O editor em um layout escuro e compacto com um projeto fictício chamado tide-clock. Os arquivos ficam à esquerda, tide.ts no centro e um chat vazio à direita.",
      },
      "vscode-code-move": {
        intro:
          "Código que foi para outro arquivo parece uma grande exclusão e uma grande adição. Veja o bloco deslizar até o novo lugar e depois leia o que sobrou.",
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, Git e 12 GB livres. A primeira instalação leva cerca de 5 minutos.",
        task: "Revisar código que mudou de arquivo",
        workflow:
          "Abra um diff com vários arquivos e pressione Option-F7. As linhas movidas se recolhem em uma linha nos dois arquivos. Clique no nome de um arquivo para ir à outra ponta. Linhas que também foram editadas continuam visíveis.",
        alt: "Uma comparação no VS Code em que uma classe foi para um arquivo próprio. O bloco desliza do arquivo antigo para o novo e se recolhe em uma linha que diz de onde veio. Depois as linhas voltam.",
      },
      "vscode-pr-map": {
        intro:
          "Abra um pull request e veja cada arquivo alterado como um bloco, agrupado por pasta. Quanto maior a mudança, maior o bloco.",
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, e Git. Pull requests privados não abrem pelo endereço. Nesse caso, compare os branches no seu Mac.",
        task: "Se localizar em um pull request grande",
        workflow:
          "Escolha Pull Request Map: Open Comparison na paleta de comandos e cole o endereço de um pull request público. Com a comparação aberta e o Canvas desativado, escolha Pull Request Map: Toggle Map na paleta. Clique em um bloco para abrir o diff e pressione Option-Command-R para marcar o arquivo como revisado.",
        alt: "Um mapa dos 192 arquivos alterados em um pull request do VS Code, agrupados por pasta. O nome throwIfCanceled está escolhido e os arquivos que o usam continuam claros. Um deles abre como diff e depois o mapa volta.",
      },
      "vscode-peel-stack": {
        intro:
          "Veja uma pilha de pull requests como um só diff e depois o que cada um mudou sozinho.",
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, e Git. Pull requests privados não abrem pelo endereço. Nesse caso, compare os branches no seu Mac.",
        task: "Revisar pull requests que dependem uns dos outros",
        workflow:
          "Escolha Git: Peel the Stack na paleta de comandos e cole o endereço de um pull request público da pilha. Pressione Enter para ver o diff combinado. Puxe um número para a direita e arraste para baixo para percorrer os pull requests um por vez.",
        alt: "Uma lista de 21 pull requests do PyTorch se dobra em um só diff combinado. O ponteiro puxa o primeiro número e desce, e o diff mostra um pull request por vez. Depois a lista se abre de novo.",
      },
      "vscode-canvas": {
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, Git e 12 GB livres. A primeira instalação leva cerca de 5 minutos.",
        task: "Seguir uma importação entre arquivos abertos",
        workflow:
          "Escolha View → Appearance → Toggle Canvas. Siga a linha até o arquivo importado e edite o código no cartão. Escolha Toggle Canvas novamente para voltar às abas.",
        alt: "No VS Code, três pôsteres de faróis e três arquivos de código ficam em uma única tela. Linhas ligam index.html aos dois arquivos que ele carrega. A visualização se aproxima do pôster de Heceta Head e depois se afasta.",
      },
      "openpencil-spacing-guides": {
        task: "Meça os espaços entre as formas de uma linha",
        workflow:
          "Selecione juntas as formas e escolha View → Compare gaps ou pressione Alt+Shift+R. Leia as distâncias em pixels entre formas vizinhas. Os espaços iguais têm rótulos cinza, e o que é diferente tem um vermelho. Confira qual forma está fora do lugar antes de movê-la.",
        alt: "Quatro quadrados coloridos selecionados em uma linha, com rótulos cinza em dois espaços de 24 pixels e um vermelho em um espaço de 40 pixels.",
      },
      "openpencil-stress-test-text": {
        task: "Encontre texto que estoura um layout traduzido",
        workflow:
          "Selecione uma moldura e pressione Alt+Shift+T. O OpenPencil coloca uma cópia temporária à direita com texto mais longo e com acentos. Verifique o botão de teste e examine a lista de recursos em busca de linhas extras. Os rótulos mais longos simulam a expansão para você testar o layout antes que as traduções cheguem.",
        alt: "Duas versões de um cartão de assinatura com o rótulo de teste mais longo cortado na borda direita.",
        link: "Como equipes testam traduções mais longas em um design",
      },
      "openslide-print-handouts": {
        task: "Imprima três slides por página com notas",
        workflow:
          "Abra Download e escolha Print handouts. Cada página A4 combina três miniaturas de slide com oito linhas pautadas por slide. Salve primeiro um PDF para verificar os rótulos pequenos do gráfico e depois imprima cópias para a sala. Uma última página curta mantém o mesmo espaço para escrever.",
        alt: "Duas páginas de material impresso com miniaturas de slides à esquerda e espaço pautado para notas à direita.",
        detailAlt:
          "A opção “Print handouts” está destacada no menu de exportação do Open Slide, sobre a apresentação “Papercut Zine Fest 2027”.",
        link: "Usuários do PowerPoint sobre deixar espaço para notas manuscritas",
      },
      "pdfcraft-find-duplicates": {
        task: "Conferir páginas repetidas",
        workflow:
          "Escolha Edit → Pages → Find duplicate pages. Confira as cópias e desmarque as que deseja manter antes de excluir.",
        alt: "Guia de viagem com foto de uma costa rochosa.",
      },
      "photocraft-layer-names": {
        task: "Renomear várias camadas",
        workflow:
          "Selecione as camadas e escolha Layer → Find and Replace Layer Names. Deixe a substituição vazia para remover o texto.",
        alt: "Cartaz do litoral com cinco nomes que começam com Spring.",
      },
      "openpencil-copy-all-text": {
        task: "Reunir textos para revisão",
        workflow:
          "Clique com o botão direito na seleção e escolha Copy/Paste as → Copy all text.",
        alt: "Cartão de balsa com horário de saída e botão de reserva.",
      },
      "pdfcraft-find-blanks": {
        task: "Encontre os versos em branco em uma digitalização PDF frente e verso",
        workflow:
          "Escolha Edit → Pages → Find blank pages. O PDFCraft verifica a digitalização localmente e seleciona as prováveis páginas em branco. Examine as miniaturas selecionadas em busca de assinaturas fracas, marcas de lápis ou um parágrafo final curto. Desmarque as páginas que você precisa manter antes de excluir o restante junto.",
        alt: "O PDFCraft mostra um exemplo de pedido de compra ao lado de uma página digitalizada em branco. As páginas 2, 4 e 6 estão selecionadas no painel de miniaturas.",
        detailAlt:
          "O comando Find blank pages no menu de miniaturas das páginas PDF.",
        link: "Como usuários do Acrobat lidam com páginas em branco em digitalizações",
      },
      "photocraft-separate-texture": {
        task: "Separe a textura do tom com separação de frequências",
        workflow:
          "Selecione uma camada de pixels visível em uma foto RGB de 8-bit e escolha Image → Separate texture. Na pré-visualização Tone, aumente Radius até que o detalhe fino desapareça mas as bordas maiores permaneçam nítidas. Mude para Texture para verificar o detalhe, aplique e retoque as duas camadas separadamente.",
        alt: "Um close da casca de laranja com a pré-visualização Tone e um raio de separação de três pixels.",
        detailAlt:
          "O PhotoCraft mostra a foto de frutas cítricas com as camadas “Texture” e “Tone” do grupo “Frequency Separation” acima do fundo original.",
        link: "Retocadores discutindo separação de frequências no Photoshop",
      },
      "excalidraw-tidy-diagram": {
        task: "Organizar um fluxograma confuso",
        workflow:
          "Selecione as formas e as setas, clique com o botão direito em uma forma e escolha Tidy diagram. Os ramos ficam lado a lado e as setas continuam conectadas. As formas bloqueadas não se movem. Desfazer restaura a disposição original.",
        beforeAlt:
          "Setas se cruzam entre as caixas de um diagrama de envio de fotos, e algumas passam por trás de outras caixas.",
        alt: "O mesmo diagrama em quatro linhas. As setas vão de cima para baixo sem se cruzar.",
      },
      "svgedit-merge-shades": {
        task: "Unificar cores de preenchimento quase idênticas em um SVG",
        workflow:
          "Escolha Merge shades no menu do SVG-Edit. Confira a prévia e desmarque os preenchimentos sólidos que deseja manter separados. Clique em Merge para aplicar os grupos marcados ou pressione Esc para cancelar. Desfazer restaura todos os tons de uma vez.",
        alt: "A janela Merge shades do SVG-Edit agrupa cinco formas em três azuis parecidos.",
      },
      "squoosh-limit-size": {
        task: "Comprima um JPEG para caber em um limite de tamanho",
        workflow:
          "Escolha MozJPEG, digite 50 KB em Limit size e clique em Fit. Arraste o divisor sobre as pétalas para conferir os detalhes. Se o arquivo passar do limite mesmo na qualidade mínima, reduza as dimensões e tente de novo.",
        alt: "O Squoosh mostra o divisor sobre um panda-vermelho e o campo Limit size.",
      },
      "univer-compare-sheets": {
        task: "Compare duas versões de uma planilha",
        workflow:
          "Clique com o botão direito na guia da planilha original, escolha Compare sheets e selecione a planilha revisada. Use um identificador estável como um código de produto para parear linhas. Na planilha de comparação, verifique preços alterados separadamente de itens adicionados ou removidos para que um orçamento reordenado seja mais fácil de revisar.",
        alt: "Uma planilha de comparação mostrando preços antigos e novos, diferenças e linhas adicionadas e removidas codificadas por cores.",
        link: "Um usuário do Excel comparando estimativas revisadas",
      },
      "univer-formula-auditor": {
        task: "Rastreie uma fórmula até suas entradas",
        workflow:
          "Selecione o total e escolha Formulas → Audit formulas. Leia os valores intermediários na barra lateral para encontrar o primeiro resultado inesperado. Siga Precedents para ver quais células alimentam a fórmula e verifique Dependents para ver quais outros totais uma correção afetaria.",
        alt: "Uma previsão de vendas com as células usadas em um cálculo destacadas ao lado da fórmula e do seu resultado.",
        detailAlt:
          "O Univer liga a fórmula da reserva para imprevistos em F9 aos subtotais do projeto e à taxa de 7,5%. O orçamento total aparece destacado porque depende de F9.",
      },
      "univer-match-names": {
        task: "Combine nomes de empresas em duas listas",
        workflow:
          "Selecione a primeira lista, clique com o botão direito e escolha Match names. Escolha o segundo intervalo e verifique se a primeira linha contém cabeçalhos. Revise pares incertos antes de confiar nos resultados. Uma variação de ortografia pode se referir à mesma empresa, mas dois nomes semelhantes também podem ser contas separadas.",
        alt: "A nova planilha separa as correspondências seguras, as que exigem análise e os nomes sem correspondência.",
        beforeAlt:
          "Contas de faturamento e CRM ao lado de pontuações de correspondência e uma contagem de pares que precisam de revisão.",
        link: "Uma discussão no Excel sobre combinar nomes inconsistentes",
      },
      "univer-split-rows": {
        task: "Divida uma lista em uma célula em linhas separadas",
        workflow:
          "Selecione a coluna da lista de convidados, clique com o botão direito e escolha Split rows. Vírgulas, pontos e vírgulas e quebras de linha separam os nomes. Coloque um nome como “Lee, Kim” entre aspas duplas para mantê-lo junto. A nova planilha repete o evento, o horário e a sala para cada convidado.",
        alt: "Uma linha por convidado com a data, o horário e a sala do evento repetidos ao lado de cada nome.",
        link: "Um usuário do Excel transformando listas de participantes em linhas",
      },
      "univer-unpivot-columns": {
        task: "Transforme colunas mensais em linhas",
        workflow:
          "Selecione a tabela e escolha Unpivot columns no menu de contexto. Mantenha Item como identificador, verifique a pré-visualização ao vivo e clique em Create sheet. Cada mês agora tem sua própria linha com Item, Date e Value em uma nova planilha, e a original não muda.",
        alt: "Na nova planilha, cada item tem uma linha por mês com as colunas Item, Date e Value.",
        beforeAlt:
          "Colunas mensais ao lado do painel Unpivot columns com sua pré-visualização.",
        link: "Uma discussão no Excel sobre transformar relatórios mensais em linhas",
      },
      "zed-compare-syntax": {
        task: "Leia um diff de código sem ruído de formatação",
        workflow:
          "Abra um arquivo com edições locais e execute Compare syntax do executor de tarefas do Zed ou pressione ⌥⇧⌘D. Revise as alterações em relação ao Git HEAD. Um cálculo alterado se destaca mesmo depois que um formatador reorganizar todo o arquivo. A tarefa usa Difftastic quando instalado.",
        alt: "O Zed destaca a mudança de North para South em ferry-a.ts. Os horários de partida continuam iguais.",
        detailAlt:
          "Depois de ignorar 57 linhas com mudanças de formatação, o Zed informa que a sintaxe de pricing.ts não mudou.",
        link: "Usuários do Zed pedindo suporte ao Difftastic",
      },
      "zed-open-workspace": {
        task: "Abra um workspace do VS Code no Zed",
        workflow:
          "Execute Open workspace no executor de tarefas do Zed ou pressione ⌥⇧⌘O. Escolha um arquivo .code-workspace para abrir suas pastas locais em uma janela. Expanda cada raiz de projeto na barra lateral para verificar se a API, a biblioteca compartilhada e o cliente web estão presentes.",
        alt: "Uma árvore de projeto do Zed com várias pastas locais abertas ao lado de um editor TypeScript.",
        link: "O pedido do Zed por suporte a .code-workspace",
      },
      "rscode-pr-map": {
        task: "Revisar um pull request ou branch como um mapa visual",
        workflow:
          "Abra um projeto confiável no RSCode. Pressione ⌃⌘M (ou execute Pull Request Map: Open Comparison) e escolha um intervalo Git local, alterações do diretório de trabalho ou uma URL pública de PR no GitHub. Clique em qualquer bloco para abrir o diff nativo no RSCode e marque como revisado com ⌥⌘R.",
        alt: "Mapa de Pull Request no RSCode exibindo arquivos TypeScript alterados em blocos por pasta com contagens de linhas e notas locais.",
        detailAlt:
          "Mapa de Pull Request no tema claro do RSCode com blocos por pasta e inspetor de arquivo à direita.",
      },
      "rscode-peel-stack": {
        task: "Inspecionar uma pilha de commits camada por camada",
        workflow:
          "Abra um projeto confiável no RSCode. Pressione ⌃⌘K (ou execute Peel the Stack: Open Stack) e escolha um intervalo de commits ou sequência de branches. Comece em All para ver o diff combinado e use as setas para cima e para baixo para destacar cada camada.",
        alt: "Camadas da Pilha no RSCode com a camada 2 selecionada e aviso de edição posterior na camada 3 em invoice.ts.",
        detailAlt:
          "Camadas da Pilha no tema claro do RSCode com camadas numeradas à esquerda e prévia de diff à direita.",
      },
      "zen-snooze-tabs": {
        task: "Traga uma guia do navegador de volta amanhã",
        workflow:
          "Abra Snooze tabs na página que você quer revisar. Escolha Tomorrow 9 AM ou defina um horário personalizado. A guia sai do espaço de trabalho até o momento dela. Se você precisar dela antes, encontre a página na lista adiada e escolha Wake now.",
        alt: "Um artigo de viagem com opções para amanhã, próxima semana ou um horário personalizado e uma ação Wake now.",
        link: "A abordagem de um usuário do Zen para adiar guias",
      },
      "vscode-live-component": {
        intro:
          "Veja seu componente React logo abaixo da linha de código dele. Arraste um número e ele muda ao vivo.",
        requires:
          "Somente para Mac. Requer Xcode Command Line Tools, Node.js 22.18 ou mais recente, Git e 12 GB livres. A primeira instalação leva cerca de 5 minutos. Funciona com projetos React que usam Vite.",
        task: "Ajustar um valor em uma tag JSX",
        workflow:
          "Inicie o servidor de componentes em um projeto Vite de confiança. Posicione o cursor dentro de uma tag JSX e escolha Toggle Live Component. Segure Command e arraste um número para a esquerda ou a direita. Desfaça uma vez para voltar ao valor inicial.",
        beforeAlt: "Uma tag JSX com um valor numérico no editor.",
        alt: "O componente React renderizado logo abaixo da tag.",
      },
      "code-server-vertical-tabs": {
        task: "Encontre um editor aberto em uma lista vertical de guias",
        workflow:
          "Abra a visualização Tabs na barra lateral e digite parte de um nome de arquivo, como .test, em Filter open tabs. Só os arquivos correspondentes, como cart.test.ts e tax.test.ts, ficam na lista. Selecione uma entrada para ir para esse arquivo.",
        alt: "Uma lista vertical de arquivos TypeScript abertos, filtrada para cart.test.ts e tax.test.ts, ao lado do arquivo ativo.",
        detailAlt:
          "A barra lateral “Tabs” agrupa seis arquivos por painel do editor. Os arquivos orbit.ts e planets.ts estão abertos lado a lado.",
      },
      "excalidraw-export-grid": {
        task: "Exportar um desenho com a grade",
        workflow:
          "Abra Export image e ative Include grid. Confira suas formas com as linhas da grade na prévia e salve o desenho em PNG ou SVG. Você também pode copiar o PNG direto para um documento. O fundo e o modo escuro são independentes da grade.",
        alt: "Um retângulo arredondado e uma elipse na prévia de exportação do Excalidraw com a grade ativada.",
        link: "Por que os usuários do Excalidraw querem a grade na imagem exportada",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "Bibliotecas de formas para fluxogramas e redes",
          "1": "Conectores que acompanham as formas quando você as move",
          "2": "Várias páginas em um só diagrama",
          "3": "Importação do Visio (.vsdx)",
          "4": "Exportação para PNG, SVG e PDF",
        },
      },
      handy: {
        overview:
          "Pressione um atalho, fale, e o Handy cola suas palavras onde você está digitando. O modelo de fala roda no seu computador.\n\nGet instala o Handy em Macs com Apple silicon. O Handy pede acesso ao microfone e à acessibilidade e baixa o modelo de fala escolhido antes do primeiro ditado.\n\nOs trechos de voz e a formatação falada trabalham em uma cópia do texto que você cola do histórico do Handy. Os trechos substituem uma frase salva. A formatação transforma “new line” e “new paragraph” em quebras. Nenhum deles muda o que o Handy digita enquanto você dita.",
        features: {
          "0": "Dite no app em que você está digitando",
          "1": "Escolha um modelo de fala local",
          "2": "Copie uma transcrição recente do histórico",
        },
      },
      openwhispr: {
        overview:
          "Dite diretamente no aplicativo em que você escreve ou converta uma gravação em texto. Escolha um modelo de reconhecimento de fala local para manter o áudio no computador ou conecte um serviço de nuvem.\n\nO botão “Get” instala o OpenWhispr em Macs com chip da Apple. O vídeo mostra o aplicativo para Linux.\n\nQuando transcrevemos uma gravação curta com o Ribbon, a legenda exportada em SRT cobriu apenas os três primeiros segundos.",
        features: {
          "0": "Ditar uma nota",
          "1": "Importar arquivos de áudio",
          "2": "Exportar texto e legendas em SRT",
        },
      },
      yogurt: {
        overview:
          "O Yogurt transcreve chamadas e prepara um resumo sem que um bot entre na reunião. Confira os nomes e prazos na transcrição antes de compartilhar o resumo.\n\nVocê pode instalar o Yogurt em um Mac com chip da Apple e macOS 14.4 ou posterior. Na primeira vez que você abre o app, ele baixa vários gigabytes de modelos. As imagens mostram a versão para Linux.",
        features: {
          "0": "Importe notas do Granola",
          "1": "Pesquise nas transcrições",
          "2": "Confira os próximos passos",
        },
      },
      meetily: {
        overview:
          "Meetily Community requer um Apple silicon Mac. Quando você clica em Get, o Desktop pergunta antes de baixar o app (48.1 MB) de Zackriya Solutions e cinco arquivos de modelo (3.41 GB no total) de Hugging Face. Parakeet transcreve gravações e Qwen cria resumos no seu Mac.\n\nPara uma gravação em Downloads ou em Desktop, abra primeiro o Meetily. No Agent-Native, escolha “Copy recording to Meetily” e depois importe a cópia no Meetily.\n\nVerifique nomes e prazos na transcrição antes de compartilhar suas notas. As imagens mostram a edição para Linux.",
        features: {
          "0": "Transcrever reuniões gravadas",
          "1": "Pesquisar na transcrição",
          "2": "Resumir uma chamada localmente",
        },
      },
      hex: {
        overview:
          "Dite uma mensagem ou um rascunho em um Mac com Apple silicon executando macOS 15 ou posterior.\n\nNo nosso Mac, o Hex baixou automaticamente cerca de 733 MB de arquivos de modelo de fala na primeira vez que o abrimos. O app de 49.8 MB é separado. Quando os modelos estiverem prontos, você pode ditar offline.",
        features: {
          "0": "Cole o texto ditado no cursor",
          "1": "Remova palavras de preenchimento",
          "2": "Adicione nomes ao seu vocabulário",
        },
      },
      opendesign: {
        overview:
          "Revise um protótipo em uma versão local do OpenDesign e faça perguntas sobre cada elemento.",
        features: {
          "0": "Inspecionar o código",
          "1": "Fixar comentários nos elementos",
          "2": "Explorar modelos de design",
        },
      },
      pireel: {
        overview:
          "Corte e organize clipes na linha do tempo, adicione legendas à mão ao primeiro clipe de vídeo e exporte em MP4. Esta versão não inclui IA hospedada nem transcrição automática.",
        features: {
          "0": "Importar clipes de vídeo",
          "1": "Editar o texto das legendas",
          "2": "Exportar em MP4",
        },
      },
      presenton: {
        overview:
          "Crie slides manualmente ou use um modelo que você configura nesta versão local do Presenton.",
        features: {
          "0": "Editar o texto dos slides",
          "1": "Alterar layouts",
          "2": "Revisar a estrutura",
        },
      },
      lightcraft: {
        overview:
          "O LightCraft é uma alternativa gratuita e de código aberto ao Lightroom para organizar um ensaio e editar fotos sem alterar os originais. Amplie duas fotos ao mesmo tempo ou alterne entre elas com o mod opcional Comparação intermitente para ver qual está mais nítida. Você pode salvar suas escolhidas em uma folha de contato em PDF com os nomes dos arquivos, pronta para imprimir.\n\nUse o aplicativo para Mac para importar um catálogo do Lightroom Classic. As coleções inteligentes viram álbuns comuns.",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "Recorte preciso",
      "lightcraft-darkroom": "Tema Darkroom",
      "figcraft-pdf-page-order": "Ordem das páginas do PDF",
      "thread-notifications": "Notificações por conversa",
      "thread-compaction": "Modo de compactação de conversas",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "Atividade ao vivo",
      "j3-code": "J3 Code",
      "workspace-panel": "Painel do espaço de trabalho",
      "image-switcher": "Seletor de imagens",
      "excalidraw-run-diagram": "Executar diagrama",
      "drawdb-copy-join": "Copiar JOIN",
      "drawdb-find-unindexed-keys": "Encontrar chaves sem índice",
      "actual-budget-check-balances": "Conferir saldos",
      "actual-budget-find-repeats": "Encontrar possíveis duplicatas",
      "stackedit-paste-table": "Colar tabela",
      "stackedit-check-anchors": "Verificar âncoras",
      "mermaid-rename-node": "Prévia da alteração",
      "mermaid-number-edges": "Numerar arestas",
      "plannotator-check-overlaps": "Verificar sobreposições",
      "plannotator-check-anchors": "Verificar âncoras",
      "open-webui-compare-answers": "Comparar respostas",
      "open-webui-collect-code": "Reunir código",
      "svgedit-select-matching-paint": "Selecionar cor correspondente",
      "svgedit-merge-shades": "Mesclar tons",
      "graphviz-trace-branch": "Rastrear ramo",
      "graphviz-shortest-route": "Rota mais curta",
      "jsoncrack-create-patch": "Criar patch",
      "jsoncrack-find-outliers": "Encontrar anomalias",
      "dbeaver-compare-results": "Comparar resultados",
      "figcraft-check-tap-zones": "Verificar áreas de toque",
      "openpencil-preview-breakpoints": "Prévia dos pontos de quebra",
      "openslide-speaker-teleprompter": "Teleprompter do apresentador",
      "hyperframes-zoom-clicks": "Zoom nos cliques",
      "pdfcraft-interleave-scans": "Intercalar digitalizações",
      "pdfcraft-split-spreads": "Dividir páginas duplas",
      "jspaint-mirror-brush": "Pincel espelhado",
      "jspaint-tile-preview": "Prévia em mosaico",
      "deckcraft-estimate-pacing": "Estimar duração",
      "vscode-code-move": "Ver o código se mover",
      "vscode-canvas": "Tela de edição",
      "deckcraft-flag-overflow": "Sinalizar excesso",
      "wordcraft-find-repeats": "Encontrar repetições",
      "wordcraft-check-acronyms": "Verificar siglas",
      "vscode-live-component": "Componente ao vivo",
      "vscode-agent-workbench": "Espaço dos agentes",
      "vscode-pr-map": "Mapa de pull request",
      "vscode-peel-stack": "Abrir a pilha",
      "designcraft-size-cover": "Dimensionar capa",
      "designcraft-weigh-copies": "Pesar exemplares",
      "cadcraft-total-paths": "Somar caminhos",
      "cadcraft-group-circles": "Agrupar círculos",
      "filmcraft-copy-chapters": "Copiar capítulos",
      "filmcraft-zoom-clicks": "Zoom nos cliques",
      "zed-test-screenshot": "Captura abaixo do teste",
      "ghostty-tag-agent": "Mencione seu agente",
      "soundcraft-select-alternates": "Selecionar notas alternadas",
      "soundcraft-strum-chords": "Dedilhar acordes",
      "materialcraft-find-dead-ends": "Encontrar ramificações sem saída",
      "materialcraft-trace-impact": "Rastrear impacto",
      "effectcraft-find-gaps": "Encontrar lacunas",
      "effectcraft-find-busy-frames": "Encontrar picos",
      "notecraft-show-backlinks": "Mostrar backlinks",
      "notecraft-find-broken-links": "Encontrar links quebrados",
      "mailcraft-split-inbox": "Caixa de entrada dividida",
      "mailcraft-check-audience": "Verificar destinatários",
      "figcraft-explode-layers": "Separar camadas",
      "vectorcraft-compare-gaps": "Comparar espaçamentos",
      "vectorcraft-flag-fractional-edges": "Sinalizar bordas fracionárias",
      "lightcraft-focus-peaking": "Foco com destaque",
      "lightcraft-blink-compare": "Comparação intermitente",
      "solidcraft-check-bed-fit": "Verificar mesa",
      "solidcraft-compare-blanks": "Comparar blocos",
      "texturecraft-check-seams": "Verificar emendas",
      "texturecraft-budget-maps": "Orçamento de mapas",
      "photocraft-keep-the-warp": "Manter a curvatura",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "Verificar halos",
      "photocraft-smooth-brush": "Pincel suave",
      "posthog-rotate-dashboards": "Alternar painéis",
      "opendesign-comments": "Feedback de design",
      "opendesign-check-tap-targets": "Verificar áreas de toque",
      "presenton-comments": "Feedback de apresentação",
      "presenton-flag-overflow": "Sinalizar excesso",
      "pireel-import-captions": "Importar legendas",
      "pireel-correct-all": "Localizar e substituir",
      "musescore-find-parallels": "Encontrar paralelas",
      "musescore-check-page-turns": "Verificar viradas de página",
      "kdenlive-cut-pauses": "Cortar as pausas",
      "kdenlive-vertical-copy": "Criar cópia vertical",
      "audacity-detect-plosives": "Detectar plosivas",
      "audacity-tame-sibilance": "Domar a sibilância",
      "figcraft-classic-tools": "Interface clássica",
      "figcraft-original-tabs": "Abas originais",
      "figcraft-agent-mentions": "Menções a agentes",
      "figcraft-compare-gaps": "Comparar espaçamentos",
      "figcraft-export-presets": "Conjuntos de exportação",
      "figcraft-merge-shades": "Mesclar tonalidades",
      "figcraft-simulate-colorblindness": "Simular daltonismo",
      "figcraft-stress-test-text": "Teste de estresse de texto",
      "figcraft-swatch-pinning": "Amostras fixadas",
      "openpencil-simulate-colorblindness": "Simular daltonismo",
      "openpencil-agent-mentions": "Menções a agentes",
      "openpencil-merge-shades": "Mesclar tonalidades",
      "openpencil-remap-fonts": "Remapear fontes",
      "openpencil-spacing-guides": "Comparar espaçamentos",
      "openpencil-stress-test-text": "Teste de estresse de texto",
      "openpencil-copy-all-text": "Copiar todo o texto",
      "openpencil-export-sets": "Conjuntos de exportação",
      "design-check-tap-zones": "Verificar áreas de toque",
      "design-stress-text": "Estressar texto",
      "photocraft-history-wipe": "Comparar versões com um controle deslizante",
      "photocraft-darkroom": "Layout de câmara escura",
      "photocraft-agent-mentions": "Menções a agentes",
      "photocraft-layer-names": "Localizar e substituir nomes de camadas",
      "photocraft-separate-texture": "Separar textura",
      "compositor-compare-edits": "Comparar edições",
      "immich-library-shortcuts": "Atalhos da biblioteca",
      "immich-selection-focus": "Foco na seleção",
      "immich-thumbnail-privacy": "Desfocar miniaturas",
      "immich-compare-details": "Comparar detalhes",
      "immich-rank-sharpness": "Classificar nitidez",
      "excalidraw-tidy-diagram": "Organizar diagrama",
      "excalidraw-code-window": "Janela de código",
      "excalidraw-slides": "Apresentar quadros",
      "excalidraw-agent-mentions": "Menções a agentes",
      "excalidraw-export-grid": "Exportar grade",
      "excalidraw-highlight-words": "Destacar palavras",
      "excalidraw-insert-equation": "Inserir equação",
      "excalidraw-paste-table": "Colar tabela",
      "excalidraw-select-branch": "Selecionar ramificação",
      "comfyui-compare-workflows": "Comparar fluxos de trabalho",
      "comfyui-trace-inputs": "Rastrear entradas",
      "squoosh-batch-compression": "Comprimir várias imagens",
      "squoosh-choose-background": "Escolher plano de fundo",
      "squoosh-crop-freely": "Recortar livremente",
      "squoosh-limit-size": "Limitar tamanho",
      "squoosh-presets": "Receitas de compressão",
      "simple-sidebar": "Barra lateral simples",
      "browser-element-picker": "Seletor de elementos do navegador",
      inbox: "Caixa de entrada",
      "last-project": "Novo chat no último projeto",
      "code-server-ask-selection": "Perguntar sobre o código selecionado",
      "code-server-modern-workbench": "Bancada moderna",
      "code-server-vertical-tabs": "Abas verticais",
      "code-server-route-comments": "Encaminhar comentários",
      "zed-agent-tasks": "Perguntar a partir do Zed",
      "zed-compare-syntax": "Comparar sintaxe",
      "zed-open-workspace": "Abrir espaço de trabalho",
      "rscode-pr-map": "Mapa de Pull Request",
      "rscode-peel-stack": "Camadas da Pilha",
      "zed-cursor-mode": "Modo Cursor",
      "ghostty-assistant-handoff":
        "Histórico do assistente e transferência de tela",
      "ghostty-fix-this-error": "Corrigir erros",
      "ghostty-natural-language-terminal": "Sugerir comandos",
      "ghostty-toggle-tabs": "Alternar abas",
      "opencode-diff-bookmarks": "Marcadores de diff",
      "opencode-review": "Revisar progresso",
      "openclaw-prompt-preflight": "Verificar antes de enviar",
      "openclaw-session-brief-export": "Copiar resumo de transferência",
      "opendaw-select-alternates": "Selecionar notas alternadas",
      "opendaw-strip-silence": "Remover silêncio",
      "helio-arpeggio-patterns": "Padrões de arpejo",
      "helio-custom-scale": "Escala personalizada",
      "hyperframes-copy-chapters": "Copiar capítulos",
      "hyperframes-linked-narration": "Substituir narração",
      "appflowy-agent-mentions": "Mencionar agentes",
      "appflowy-assistant":
        "Perguntar a um assistente sobre o texto selecionado",
      "appflowy-export-markdown": "Exportar Markdown",
      "memos-carry-unfinished": "Transferir pendências",
      "memos-split-headings": "Dividir cabeçalhos",
      "gridcraft-compare-sheets": "Comparar planilhas",
      "gridcraft-unpivot-columns": "Desdinamizar colunas",
      "univer-match-names": "Corresponder nomes",
      "univer-agent-mentions": "Menções a agentes",
      "univer-compare-sheets": "Comparar planilhas",
      "univer-formula-auditor": "Auditar fórmulas",
      "univer-split-rows": "Dividir linhas",
      "univer-unpivot-columns": "Desdinamizar colunas",
      "univer-highlight-duplicates": "Destacar duplicados",
      "univer-quick-pivot": "Tabela dinâmica rápida",
      "univer-keep-latest": "Manter mais recentes",
      "openslide-agent-mentions": "Menções a agentes",
      "openslide-loop-slides": "Repetir slides",
      "openslide-print-handouts": "Imprimir folhetos",
      "openslide-skip-slides": "Pular slides",
      "openslide-speaker-notes": "Ensaiar tempo dos slides",
      "pdfcraft-agent-mentions": "Menções a agentes",
      "pdfcraft-compare-ocr": "Comparar texto digitalizado",
      "pdfcraft-find-blanks": "Encontrar páginas em branco",
      "pdfcraft-find-duplicates": "Encontrar páginas duplicadas",
      "dbeaver-assistant": "Perguntar a um assistente sobre SQL",
      "dbeaver-copy-mermaid": "Copiar Mermaid",
      "dbeaver-query-studio": "Estúdio de consultas",
      "posthog-pin-baseline": "Fixar linha de base",
      "zen-agent-split-view": "Visualização dividida com agente",
      "zen-ask-my-tabs": "Perguntar entre abas",
      "zen-link-scrolling": "Vincular rolagem",
      "zen-smart-history": "Encontrar uma visita passada",
      "zen-snooze-tabs": "Adiar abas",
      "zen-tab-cleanup": "Arquivar abas inativas",
      "zen-website-redesign": "Estilos de leitura do site",
      "brave-ask-my-tabs": "Comparar abas selecionadas",
      "drawio-loose-connectors": "Verificar conectores soltos",
      "drawio-compare-revisions": "Comparar versões",
      "rustyfiles-compare-folders": "Comparar pastas",
      "syncthing-sync-help": "Copiar relatório de sincronização",
      "syncthing-test-ignores": "Testar regras de ignorar",
      "mail-priority-inbox": "Caixa prioritária",
      "mail-split-pane": "Painel de leitura dividido",
      "mail-compose-dock": "Composição fixada",
      "mail-unanswered-questions": "Perguntas não respondidas",
      "clips-copy-chapters": "Copiar capítulos",
      "clips-loop-selection": "Repetir seleção",
      "calendar-conflict-preview": "Prévia de conflitos",
      "calendar-focus-blocks": "Blocos de foco",
      "calendar-meeting-briefs": "Resumos pré-reunião",
      "super-productivity-freshstart": "Reagendar tarefas atrasadas",
      "super-productivity-focus3": "Três prioridades de hoje",
      "super-productivity-quick-capture": "Captura rápida",
      "lapce-review-changes": "Revisar alterações",
      "codeedit-review-changes": "Revisar alterações",
      "mailspring-split-inbox": "Caixa de entrada dividida",
      "chrome-devtools-quick-ports": "Predefinições de servidor dev",
      "chrome-devtools-responsive-bar": "Barra de viewport responsiva",
      "mailspring-check-recipients": "Verificar destinatários",
      "mailspring-palette": "Comandos de e-mail",
      "mailspring-smart-followups": "Lembretes de acompanhamento",
      "storybook-story-jump": "Acesso rápido a stories",
      "storybook-viewport-bar": "Barra de viewport responsiva",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "Escolha Darkroom em Exibir → Aparência para ter painéis flutuantes e uma barra estreita.",
      "figcraft-pdf-page-order":
        "Em Arquivo, reordene os quadros no PDF sem movê-los na tela.",
      "thread-notifications":
        "Clique com o botão direito na conversa para escolher alertas, som ou silêncio só para ela.",
      "thread-compaction":
        "Escolha quanto histórico manter em cada conversa do T3 Code. Inicie cada ciclo com uma nota curta.",
      captains:
        "Mantenha agentes e tópicos no topo da barra lateral. Por @be_arsh.",
      foyer: "Veja o que precisa de atenção",
      "foyer-fleet": "Organize conversas em um quadro",
      "foyer-activity": "Acompanhe os arquivos que o agente lê e altera",
      "j3-code":
        "Conversas compactas em uma linha por padrão, visual de vidro, skills primeiro no menu / e arquivamento de conversas concluídas com confirmação. Inclui Painel do espaço de trabalho e Seletor de imagens.",
      "workspace-panel":
        "Painel lateral direito compacto inspirado no J3 que reúne detalhes do espaço de trabalho e uso em seções recolhíveis, aberto pelo controle nativo de detalhes da conversa.",
      "image-switcher":
        "Abra um grupo de imagens no T3 Code para desktop e pule direto entre elas pelos botões com nome abaixo da prévia, mantendo as teclas de seta.",
      "excalidraw-run-diagram":
        "Pressione o botão de reprodução e acompanhe um pulso pelas setas do diagrama.",
      "mailspring-check-recipients":
        "Para quem já tem o Mailspring instalado. Veja se você está respondendo ao grupo inteiro e mude para apenas o remetente antes de enviar.",
      "mailspring-palette":
        "Para quem já tem o Mailspring instalado. Digite uma ação e aplique-a à mensagem selecionada.",
      "mailspring-smart-followups":
        "Para quem já tem o Mailspring instalado. Identifique conversas sem resposta. Com um clique, adie o lembrete ou escreva uma mensagem de acompanhamento.",
      "mailspring-split-inbox":
        "Para quem já tem o Mailspring instalado. Veja as conversas pessoais e deixe as newsletters em uma visualização separada para ler depois.",
      "drawdb-copy-join": "Copie o JOIN SQL mais curto entre duas tabelas.",
      "drawdb-find-unindexed-keys":
        "Encontre chaves estrangeiras sem um índice correspondente.",
      "actual-budget-check-balances":
        "Compare os saldos das contas com as transações em uma exportação JSON completa do YNAB antes de importar.",
      "actual-budget-find-repeats":
        "Encontre possíveis pagamentos e depósitos repetidos por conta, favorecido, data e valor.",
      "stackedit-paste-table":
        "Cole um intervalo de células no editor para criar uma tabela Markdown.",
      "stackedit-check-anchors":
        "Clique com o botão direito em um link de título na prévia para encontrar links quebrados e ir ao Markdown correspondente.",
      "mermaid-rename-node":
        "Veja todas as linhas afetadas antes de alterar o ID de um nó.",
      "mermaid-number-edges":
        "Clique no número ao lado de uma seta do fluxograma para ir à linha de código dela.",
      "plannotator-check-overlaps":
        "Alterne entre edições que afetam as mesmas palavras antes de enviar o feedback.",
      "plannotator-check-anchors":
        "Vá de um link quebrado direto para o lugar dele no Markdown.",
      "open-webui-compare-answers":
        "Veja quais palavras ou linhas mudaram entre duas respostas à mesma pergunta.",
      "open-webui-collect-code":
        "Baixe todos os blocos de código de uma resposta em ordem em um único arquivo Markdown.",
      "svgedit-select-matching-paint":
        "Selecione formas visíveis e desbloqueadas com a mesma cor de preenchimento ou contorno.",
      "svgedit-merge-shades":
        "Confira as cores de preenchimento parecidas, escolha quais tons combinar e desfaça tudo de uma só vez.",
      "graphviz-trace-branch":
        "Veja quais nós são inacessíveis a partir do nó escolhido sem alterar o código DOT.",
      "graphviz-shortest-route":
        "Veja o caminho com menos arestas entre dois nós.",
      "jsoncrack-create-patch":
        "Compare duas versões do seu JSON e copie ou baixe as mudanças como um patch.",
      "jsoncrack-find-outliers":
        "Clique com o botão direito em um array para ir aos objetos com chaves ausentes ou tipos de valor inconsistentes. Pressione Escape para limpar.",
      "dbeaver-compare-results":
        "Combine dois resultados SQL por uma coluna única para encontrar células adicionadas, removidas e alteradas.",
      "figcraft-check-tap-zones":
        "Encontre áreas de toque pequenas e veja quais se sobreporiam se fossem ampliadas.",
      "openpencil-preview-breakpoints":
        "Compare um frame de layout automático nas larguras de celular, tablet e computador, lado a lado.",
      "openslide-speaker-teleprompter":
        "Leia as anotações com rolagem automática sem perder de vista o próximo slide e o tempo decorrido.",
      "hyperframes-zoom-clicks":
        "Amplie os controles clicados usando o registro de cliques de uma gravação.",
      "pdfcraft-interleave-scans":
        "Combina uma pilha de frentes e uma pilha invertida de versos em um único PDF na ordem correta.",
      "pdfcraft-split-spreads":
        "Transforma uma digitalização com duas páginas de livro por imagem em páginas individuais legíveis em ordem.",
      "jspaint-mirror-brush":
        "Pinte formas simétricas em um único traço com espelhamento horizontal ou vertical do pincel.",
      "jspaint-tile-preview":
        "Visualize padrões contínuos em uma grade 3x3 ao vivo enquanto pinta o bloco central.",
      "deckcraft-estimate-pacing":
        "Encontre slides cujas anotações levam mais tempo para ler em voz alta do que o tempo do slide.",
      "vscode-code-move":
        "Veja o código movido ir até o novo arquivo e depois leia o que sobrou.",
      "vscode-canvas":
        "Edite arquivos abertos em cartões ligados pelas importações.",
      "deckcraft-flag-overflow":
        "Vá até as caixas em que o texto ultrapassa as bordas mesmo após o ajuste automático.",
      "wordcraft-find-repeats":
        "Alterne entre as cópias do mesmo parágrafo no documento.",
      "wordcraft-check-acronyms":
        "Encontre siglas usadas antes de serem escritas por extenso.",
      "vscode-live-component":
        "Arraste um número no código React e veja o componente mudar logo abaixo.",
      "vscode-agent-workbench":
        "Deixe o chat ao lado do código e alterne para a janela separada Agents em um layout escuro e compacto.",
      "vscode-pr-map":
        "Veja cada arquivo de um pull request como um bloco e amplie o diff.",
      "vscode-peel-stack":
        "Leia uma pilha de pull requests como um só diff e depois puxe qualquer um deles.",
      "designcraft-size-cover":
        "Calcule a lombada, as dobras e o tamanho total da capa de um livro com encadernação colada.",
      "designcraft-weigh-copies":
        "Estime o peso do papel de um exemplar ou da tiragem inteira.",
      "cadcraft-total-paths":
        "Some os comprimentos de linhas, arcos, círculos e polilinhas leves por camada para um orçamento de corte. Blocos são ignorados.",
      "cadcraft-group-circles":
        "Compare os círculos avulsos por diâmetro e copie as coordenadas dos centros por camada.",
      "filmcraft-copy-chapters":
        "Copie os marcadores de tempo de capítulos a partir das suas marcas para um vídeo do YouTube.",
      "filmcraft-zoom-clicks":
        "Transforme cliques gravados em quadros-chave de zoom editáveis em um clipe de vídeo.",
      "zed-test-screenshot":
        "Veja a captura que falhou logo abaixo do teste do Playwright e arraste para comparar.",
      "ghostty-tag-agent":
        "Pergunte ao @claude ou ao @codex sobre um erro no terminal e peça mudanças no comando sugerido.",
      "soundcraft-select-alternates":
        "Selecione notas alternadas de cada altura MIDI para ajustar a intensidade.",
      "soundcraft-strum-chords":
        "Desloque as notas dos acordes MIDI do grave ao agudo ou vice-versa de uma só vez.",
      "materialcraft-find-dead-ends":
        "Vá até as ramificações que não chegam a nenhuma saída do material.",
      "materialcraft-trace-impact":
        "Veja o caminho mais curto do nó selecionado até cada saída afetada.",
      "effectcraft-find-gaps":
        "Encontre lacunas na área de trabalho em que nenhuma camada visual está ativa.",
      "effectcraft-find-busy-frames":
        "Vá para as partes da área de trabalho em que mais camadas visuais se sobrepõem.",
      "notecraft-show-backlinks":
        "Vá para os parágrafos de outras páginas que têm link para a página atual.",
      "notecraft-find-broken-links":
        "Encontre links para páginas ausentes na parte do caderno em que você está pesquisando.",
      "mailcraft-split-inbox":
        "Experimente as guias Direct e Lists na caixa de entrada de exemplo do MailCraft. Em um Mac, feche o MailCraft antes de adicionar este mod; ele reconstrói o app. Você pode importar arquivos .eml e .mbox salvos na edição para navegador, mas não consegue conectar uma caixa de entrada ativa aqui.",
      "mailcraft-check-audience":
        "Destaque destinatários adicionados desde a resposta anterior junto com verificações de endereços externos e parecidos em Responder a todos.",
      "figcraft-explode-layers":
        "Incline um quadro em 3D e afaste as camadas para ver o que está por baixo.",
      "vectorcraft-compare-gaps":
        "Marque o único espaçamento irregular em uma fileira de formas selecionadas diretamente na tela.",
      "vectorcraft-flag-fractional-edges":
        "Encontre formas cujas bordas caem entre pixels no tamanho de exportação escolhido.",
      "lightcraft-focus-peaking":
        "Realce as bordas nítidas para conferir o foco.",
      "lightcraft-blink-compare":
        "Alterne entre duas fotos com exatamente a mesma posição e o mesmo zoom para destacar pequenas mudanças de foco e exposição.",
      "solidcraft-check-bed-fit":
        "Verifique se uma peça cabe na sua impressora 3D em seis orientações diferentes.",
      "solidcraft-compare-blanks":
        "Compare quanto material você removeria de um bloco retangular ou de uma barra redonda.",
      "texturecraft-check-seams":
        "Encontre bordas desencontradas que podem deixar emendas visíveis quando a textura se repete.",
      "texturecraft-budget-maps":
        "Compare o uso estimado de memória gráfica das suas texturas em resolução total e pela metade.",
      "photocraft-keep-the-warp":
        "Mantenha uma distorção de 4 × 2, 2 × 4 ou 4 × 4 ao usar Replace Contents em um objeto inteligente.",
      "photocraft-turbo":
        "Acelere a abertura de PSDs, a composição de camadas, a exportação de PNGs e o redimensionamento bicúbico.",
      "photocraft-check-fringes":
        "Encontre halos claros ou escuros em volta de um recorte e vá para cada um no Select and Mask.",
      "photocraft-smooth-brush":
        "Deixe os traços rápidos mais redondos e menos serrilhados.",
      "posthog-rotate-dashboards":
        "Escolha quais painéis se alternam em uma tela compartilhada e com que frequência.",
      "opendesign-comments":
        "Marque @Claude em um comentário para receber feedback sem sair do design.",
      "opendesign-check-tap-targets":
        "Encontre botões e links pequenos no tamanho atual da prévia.",
      "presenton-comments": "Peça ao @Claude para refinar um slide.",
      "presenton-flag-overflow": "Vá para os slides com texto cortado.",
      "pireel-import-captions":
        "Clique em Import SRT e escolha seu arquivo .srt para adicionar legendas editáveis à linha do tempo.",
      "pireel-correct-all":
        "Substitua o texto repetido dentro de cada legenda sem alterar os tempos.",
      "musescore-find-parallels":
        "Encontre quintas e oitavas paralelas onde duas partes tocam notas simples que começam juntas.",
      "musescore-check-page-turns":
        "Encontre viradas de página em que o músico tem pouco tempo para virar a folha.",
      "kdenlive-cut-pauses":
        "Crie uma cópia mais enxuta da sua linha do tempo sem os intervalos de silêncio.",
      "kdenlive-vertical-copy":
        "Transforme um projeto widescreen em uma cópia 9:16 que você ainda pode ajustar clipe por clipe.",
      "audacity-detect-plosives":
        "Marque os estouros e pancadas em uma gravação de voz para corrigir cada um deles.",
      "audacity-tame-sibilance":
        "Suavize os sons de S e SH ásperos em uma gravação de voz.",

      "excalidraw-code-window":
        "Realce a sintaxe de trechos de código em um desenho do Excalidraw.",
      "super-productivity-focus3":
        "Marque três tarefas com estrela em Today para recolher o resto e manter as urgentes visíveis.",
      "squoosh-batch-compression":
        "Compare os tamanhos dos arquivos e salve os JPEGs separadamente ou juntos em um arquivo ZIP.",
      "opencode-review":
        "Marque um arquivo como revisado e pule para a próxima diferença.",
      "figcraft-classic-tools":
        "Fixe as ferramentas no topo, com as camadas à esquerda e as opções de design à direita.",
      "photocraft-history-wipe":
        "Arraste a divisória para comparar a tela com uma versão fixada no histórico.",
      "photocraft-clean-cutout":
        "Use a detecção de assuntos da Apple no Agent-Native Desktop com macOS 14 ou posterior. O PhotoCraft independente usa sua própria ferramenta de recorte.",
      "pdfcraft-compare-ocr":
        "Compare o texto de um PDF digitalizado com um novo OCR e aplique só as correções que escolher.",
      "hyperframes-linked-narration":
        "Ouça uma nova gravação e substitua a legenda e o áudio de uma só vez.",
      "appflowy-export-markdown":
        "Exporte páginas ou espaços para Markdown com títulos, listas de tarefas, tabelas simples e código.",
      "excalidraw-paste-table":
        "Cole células copiadas de uma planilha e transforme-as de uma vez em uma tabela editável no quadro branco.",
      "univer-compare-sheets":
        "Veja exatamente quais valores mudaram entre duas versões de uma planilha.",
      "univer-formula-auditor":
        "Percorra uma fórmula passo a passo e destaque as entradas e as células que usam diretamente o resultado.",
      "univer-match-names":
        "Associe “Acme, Inc.” a “ACME Incorporated” em duas listas e deixe as correspondências ambíguas para revisão.",
      "univer-split-rows":
        "Transforme uma lista de convidados separada por vírgulas em uma linha por pessoa, com os detalhes do evento repetidos em cada linha.",
      "univer-unpivot-columns":
        "Transforme colunas mensais em linhas de datas e vendas, mantendo o nome de cada cliente.",
      "excalidraw-tidy-diagram":
        "Transforme um fluxograma emaranhado em fileiras legíveis sem desconectar as setas.",
      "excalidraw-slides":
        "Use as setas para navegar entre quadros e Esc para voltar à sua tela.",
      "appflowy-assistant": "Pergunte sobre o texto selecionado em uma página.",
      "excalidraw-agent-mentions":
        "Marque @Claude ou @ChatGPT em um comentário do diagrama para perguntar quais etapas faltam.",
      "excalidraw-export-grid":
        "Mantenha a grade atrás do desenho ao exportar em PNG ou SVG.",
      "excalidraw-highlight-words":
        "Marque apenas o prazo em amarelo sem dividir um parágrafo em caixas separadas.",
      "excalidraw-insert-equation":
        "Digite uma fração em LaTeX e obtenha uma equação nítida que você pode reabrir e editar no quadro.",
      "drawio-loose-connectors":
        "Encontre pela barra de menus pontas soltas perto de formas em um diagrama salvo.",
      "drawio-compare-revisions":
        "Revise pela barra de menus as mudanças de rótulos e conexões entre dois diagramas salvos.",
      "rustyfiles-compare-folders":
        "Encontre arquivos ausentes e alterados em duas pastas pela barra de menus.",
      "univer-agent-mentions":
        "Marque @Claude ou @ChatGPT em um comentário de célula e responda no mesmo tópico.",
      "appflowy-agent-mentions":
        "Em um comentário, pergunte a @Claude ou @ChatGPT sobre uma nota ou o texto selecionado.",
      "excalidraw-select-branch":
        "Arraste um ramo do fluxograma de uma vez, sem mover as formas que ele compartilha com outro ramo.",
      "gridcraft-compare-sheets":
        "Destaque valores alterados, adicionados e removidos entre duas planilhas.",
      "gridcraft-unpivot-columns":
        "Transforme colunas mensais em linhas em uma nova planilha e mantenha a original intacta.",
      "hyperframes-copy-chapters":
        "Copie os títulos e os horários dos capítulos para a descrição do vídeo.",
      "memos-carry-unfinished":
        "Comece um rascunho vinculado apenas com as tarefas não marcadas de uma nota.",
      "memos-split-headings":
        "Revise cada título Markdown e crie uma nota vinculada para cada um.",
      "univer-highlight-duplicates":
        "Identifique valores ou linhas repetidos e copie dados limpos para uma nova planilha.",
      "univer-quick-pivot":
        "Escolha como agrupar as vendas por região e mês e coloque os totais em uma nova planilha.",
      "posthog-pin-baseline":
        "Fixe os valores dos blocos numéricos carregados e veja o que muda ao atualizar o painel.",
      "univer-keep-latest":
        "Mantenha a linha mais recente de cada ID e salve as mais antigas como referência.",
      "design-check-tap-zones":
        "Destaque alvos de toque pequenos ou sobrepostos.",
      "design-stress-text": "Alongue os rótulos em 35% sem alterar o design.",
      "figcraft-simulate-colorblindness":
        "Veja como seu design aparece com quatro tipos de daltonismo, sem mudar as cores.",
      "openpencil-merge-shades":
        "Iguale preenchimentos e traços semelhantes em um conjunto de ícones usando o tom mais comum de cada grupo.",
      "openpencil-simulate-colorblindness":
        "Veja como pessoas que percebem as cores de formas diferentes podem enxergar seu design.",
      "openslide-print-handouts":
        "Coloque três slides ao lado de um espaço pautado para anotações em cada página do PDF.",
      "pdfcraft-find-duplicates":
        "Encontre páginas repetidas em um PDF combinado e escolha quais manter.",
      "photocraft-layer-names":
        "Troque palavras nos nomes selecionados sem mudar a imagem.",
      "openpencil-copy-all-text":
        "Copie o texto de um quadro ou de várias camadas para traduzir.",
      "pdfcraft-find-blanks":
        "Revise as páginas que parecem estar em branco em uma digitalização frente e verso e exclua apenas as que você selecionar.",
      "figcraft-original-tabs":
        "Abra cada arquivo de design em sua própria guia.",
      "figcraft-agent-mentions":
        "Marque Claude ou Codex em um comentário de design.",
      "chrome-devtools-responsive-bar":
        "Encontre os elementos que fazem uma página local ultrapassar a borda da viewport.",
      "figcraft-compare-gaps":
        "Identifique o único espaçamento irregular em uma fileira de cartões.",
      "figcraft-export-presets":
        "Adicione de uma vez exportações PNG em 1x, 2x e 3x a uma camada ou frame.",
      "figcraft-merge-shades":
        "Unifique as cores de preenchimento semelhantes na seleção sem perder as diferenças intencionais.",
      "figcraft-stress-test-text":
        "Alongue os rótulos em 35% para ver quais botões quebram quando o design é traduzido.",
      "figcraft-swatch-pinning":
        "Fixe suas amostras de cor favoritas no seletor de cores e reutilize-as em outros arquivos.",
      "openpencil-agent-mentions":
        "Marque @Claude ou @ChatGPT em um comentário de design para pedir edições no texto ou no layout.",
      "openpencil-remap-fonts":
        "Troque a fonte e escolha substitutos para os pesos que faltam.",
      "openpencil-spacing-guides":
        "Meça o espaço entre formas em pixels antes de mover qualquer coisa.",
      "openpencil-stress-test-text":
        "Visualize rótulos mais longos e com acentos em uma cópia do seu quadro para detectar texto cortado antes da tradução.",
      "openslide-agent-mentions":
        "Marque @Claude ou @ChatGPT em um comentário de slide para receber sugestões sobre o texto ou a área selecionados.",
      "openslide-loop-slides":
        "Escolha em qual slide a repetição começa e quanto tempo cada slide fica na tela.",
      "openslide-skip-slides":
        "Faça a versão curta de uma palestra sem excluir os slides técnicos da sua apresentação.",
      "openslide-speaker-notes":
        "Defina um limite de tempo para cada slide e veja quais passam dele no ensaio.",
      "pdfcraft-agent-mentions":
        "Em um comentário no PDF, pergunte a @Claude ou @ChatGPT sobre uma cláusula.",
      "storybook-story-jump":
        "Escolha qualquer story na barra superior para abri-la no seu Storybook local.",
      "storybook-viewport-bar":
        "Verifique se uma story cabe no celular, no tablet e na largura total.",
      "comfyui-compare-workflows":
        "Abra Workflow para comparar seeds, etapas, samplers e conexões com outro arquivo JSON.",
      "comfyui-trace-inputs":
        "Clique com o botão direito em um nó para selecionar tudo o que o alimenta. Pressione Esc para limpar a seleção.",
      "openpencil-export-sets":
        "Exporte cada camada selecionada em SVG e em três tamanhos de PNG em um único ZIP.",
      "clips-copy-chapters":
        "Visualize e copie capítulos editados como marcações de tempo do YouTube.",
      "clips-loop-selection":
        "Reproduza em loop um trecho selecionado da transcrição até pressionar Escape.",
      "opendaw-strip-silence":
        "Corte os silêncios entre takes vocais mantendo cada frase no ritmo.",
      "photocraft-separate-texture":
        "Divida uma camada de foto em textura e tom para retocar cada uma separadamente.",
      "super-productivity-freshstart":
        "Reagende as tarefas atrasadas de uma vez, sem mudar os prazos.",
      "photocraft-darkroom":
        "Dê mais espaço à sua foto com uma área de trabalho escura e painéis flutuantes.",
      "photocraft-agent-mentions":
        "Pergunte a @Claude ou @Codex sobre uma camada e receba a resposta na conversa de comentários dela.",
      "brave-ask-my-tabs":
        "Reúna as abas que você escolher em uma só pergunta e verifique as fontes e a redação antes de compartilhá-la.",
      "compositor-compare-edits":
        "Pela barra de menus, compare dois projetos ou imagens salvos arrastando uma divisória.",
      "helio-arpeggio-patterns":
        "Experimente cinco padrões de arpejo nos acordes selecionados.",
      "helio-custom-scale":
        "Adicione uma escala de blues que você pode editar. Use-a se ainda não adicionou escalas personalizadas.",
      "opendaw-select-alternates":
        "Selecione uma a cada duas, três ou quatro notas para editá-las juntas.",
      "squoosh-choose-background":
        "Coloque um logotipo transparente sobre a cor exata da marca antes de exportar um JPEG.",
      "squoosh-crop-freely":
        "Desenhe um corte ao redor da parte que você quer manter e compare os dois codificadores nessa mesma imagem.",
      "squoosh-limit-size":
        "Ajuste automaticamente a qualidade de JPEG, WebP ou AVIF para caber em um limite de tamanho.",
      "squoosh-presets":
        "Escolha uma receita para imagens da web, avatares ou posts para redes sociais e depois ajuste a qualidade.",
      "zen-agent-split-view":
        "Abra o Agent-Native ao lado da página atual na barra lateral do Zen.",
      "zen-ask-my-tabs":
        "Escolha as abas sobre as quais quer perguntar e revise o que vai compartilhar com o assistente.",
      "zen-link-scrolling":
        "Role duas versões de um documento ao mesmo tempo na visualização dividida.",
      "zen-snooze-tabs":
        "Guarde uma guia de pesquisa até amanhã de manhã e deixe que ela reabra no espaço de trabalho dela.",
      "zen-tab-cleanup":
        "Feche guias duplicadas e ociosas de uma vez e restaure-as depois.",
      "zen-website-redesign":
        "Salve o tamanho da fonte e o contraste para um site específico.",
      "immich-selection-focus":
        "Escureça miniaturas não selecionadas enquanto você escolhe fotos.",
      "immich-thumbnail-privacy":
        "Revele cada foto ao passar o mouse ou ao focar pelo teclado.",
      "syncthing-sync-help":
        "Revise um relatório que omite nomes de pastas, caminhos e IDs de dispositivos.",
      "super-productivity-quick-capture":
        "Digite uma tarefa, uma data, #project e uma duração em uma linha. Pressione Enter para salvar.",
      "syncthing-test-ignores":
        "Cole caminhos relativos em Ignore Patterns para ver a primeira regra correspondente antes de salvar.",
      "immich-compare-details":
        "Amplie e mova duas fotos ao mesmo tempo para comparar o mesmo ponto lado a lado.",
      "immich-rank-sharpness":
        "Veja qual das fotos quase idênticas tem os detalhes mais nítidos antes de decidir o que manter.",
      "dbeaver-copy-mermaid":
        "Cole direto em um README um diagrama editável dos relacionamentos do banco de dados.",
      "ghostty-toggle-tabs":
        "Pressione Command+B para voltar à aba anterior do Ghostty e de novo para retornar.",
      "zed-compare-syntax":
        "Veja a única expressão alterada em um arquivo cheio de edições de formatação.",
      "zed-open-workspace":
        "Abra um arquivo de espaço de trabalho do VS Code e veja todas as pastas locais de projetos aparecerem juntas no Zed.",
      "rscode-pr-map":
        "Mostra cada arquivo alterado em blocos agrupados por pasta e abre o diff com um clique.",
      "rscode-peel-stack":
        "Leia uma pilha de commits ou branches como um único diff e destaque qualquer camada.",
      "code-server-vertical-tabs":
        "Busque arquivos abertos por grupo do editor em uma barra lateral vertical.",
      "mail-priority-inbox": "Mostre as conversas importantes primeiro.",
      "calendar-conflict-preview":
        "Veja quais eventos se sobrepõem e teste até dois outros horários antes de salvar.",
      "mail-split-pane":
        "Mantenha a caixa de entrada à esquerda e leia a conversa selecionada à direita.",
      inbox:
        "Veja quais chats precisam de uma resposta, da revisão de um plano ou de uma aprovação.",
      "calendar-focus-blocks":
        "Escolha quanto tempo você precisa para se concentrar e encontre horários livres no calendário.",
      "mail-compose-dock":
        "Escreva um rascunho enquanto navega pela sua caixa de entrada.",
      "mail-unanswered-questions":
        "Veja as perguntas que seu rascunho ainda não respondeu.",
      "calendar-meeting-briefs":
        "Prepare um resumo privado a partir de um evento.",
      "dbeaver-assistant": "Pergunte sobre o SQL selecionado sem executá-lo.",
      "last-project":
        "Pressione ⌘N para começar um chat no seu projeto atual ou no último. Se nenhum projeto estiver disponível, escolha um.",
      "codeedit-review-changes":
        "Percorra as alterações de código pela barra de menus e marque o que você já revisou.",
      "ghostty-assistant-handoff":
        "Pressione Cmd+Shift+A para copiar o caminho de um arquivo com o histórico do terminal ou Cmd+Option+A para só a tela atual.",
      "ghostty-fix-this-error":
        "Selecione um erro e pressione ⇧⌘I para perguntar ao Agent-Native como corrigi-lo.",
      "ghostty-natural-language-terminal":
        "Pressione ⌘I para descrever o que você quer e pedir um comando de shell ao Agent-Native.",
      "lapce-review-changes":
        "Percorra as alterações de código pela barra de menus e marque o que você já revisou.",
      "openclaw-prompt-preflight":
        "Revise os avisos sobre comandos arriscados no prompt antes de enviar.",
      "openclaw-session-brief-export":
        "Copie trechos do seu primeiro pedido e das mensagens mais recentes para uma nota de transição editável.",
      "opencode-diff-bookmarks":
        "Fixe trechos de diff para revisitar e acompanhe os arquivos revisados em todo o seu espaço de trabalho.",
      "zed-agent-tasks":
        "Salve o código selecionado com o nome do arquivo e o número da linha para poder perguntar sobre ele a um assistente.",
      "code-server-ask-selection":
        "Copie o código selecionado com o nome do arquivo para o chat.",
      "code-server-modern-workbench":
        "Coloque a barra de ferramentas acima da barra lateral e pressione Cmd+K para perguntar a um agente sobre o código selecionado.",
      "dbeaver-query-studio":
        "Veja mais SQL e resultados com uma barra de ferramentas menor e linhas compactas e listradas.",
      "zed-cursor-mode":
        "Use os temas claro e escuro do Cursor com atalhos conhecidos do VS Code e do Cursor.",
      "code-server-route-comments":
        "Transforme uma nota de revisão // @Claude ou // @ChatGPT em uma edição direcionada que você pode inspecionar antes de aplicar.",
      "immich-library-shortcuts":
        "Pressione Alt + Shift + 1, 2 ou 3 para abrir Fotos, Álbuns ou Favoritos.",
      "zen-smart-history":
        "Pesquise seu histórico para um site em um intervalo de datas usando o teclado.",
      "chrome-devtools-quick-ports":
        "Preencha com um clique o endereço localhost para Vite, Next.js, Astro ou Storybook, sem escanear suas portas.",
    },
    modImages: {
      figcraft: {
        before: "Barra de ferramentas flutuante abaixo da camada selecionada",
        after:
          "A mesma camada selecionada com a barra de ferramentas fixa no topo",
      },
      pdfcraft: {
        before: "O número original da fatura é mantido",
        after: "O total corrigido está selecionado para substituição",
      },
      hyperframes: {
        before: "Nova gravação pronta para comparar com a legenda original",
        after: "Legenda e gravação atualizadas com a opção de desfazer",
      },
    },
    freeAlternative: "Alternativa gratuita e de código aberto ao {{product}}",
    installCount_one: "{{formatted}} instalação",
    installCount_many: "{{formatted}} instalações",
    installCount_other: "{{formatted}} instalações",
    modInstallOptions: "Usar o terminal ou seu agente",
    skillInstall: "Instalar pela habilidade",
    installSkill: "Instale a habilidade primeiro",
    terminalInstall: "Instalar pelo terminal",
    excalidrawIntro:
      "Esboce um fluxograma em um quadro branco compartilhado. Adicione o Tidy diagram para alinhar as formas conectadas ou cole células de uma planilha como uma tabela editável.",
    otherAlternatives: "Outras alternativas ao {{product}}",
    sourceChecked: "verificado em {{date}}",
    openpencilIntro:
      "Abra um arquivo .fig e edite as camadas no seu computador. Personalize o OpenPencil no Agent-Native com mods para remapear fontes ou mostrar o espaçamento entre as camadas.",
    figcraftIntro:
      "Crie um protótipo clicável a partir das suas telas. Personalize o FigCraft no Agent-Native com mods que destacam áreas de toque pequenas demais ou verificam se rótulos mais longos cabem no espaço disponível.",
    photocraftIntro:
      "Edite fotos com camadas e máscaras. No Agent-Native, adicione ao PhotoCraft uma divisória que você pode arrastar para comparar suas edições com uma versão anterior.",
    modDetail: {
      about: "Sobre {{app}}",
      more: "Mais mods para {{app}}",
      alternativeInfo:
        "{{app}} é uma alternativa de código aberto ao {{product}}. Baixe de graça e personalize com o Agent-Native.",
      appInfo: "Baixe o {{app}} de graça e personalize com o Agent-Native.",
      unavailable: "{{name}} não está disponível para instalação no momento.",
      spedUp: "Gravação acelerada.",
      get: "Obter este mod",
      forApp: "para {{app}}",
      selectMod: "Na página de {{app}}, selecione “{{name}}” em Mods.",
      before: "Antes",
      after: "Depois",
      figcraft:
        "Em “View → Panels”, escolha “Classic UI”. Selecione uma camada à esquerda e ajuste o preenchimento à direita. Volte à interface anterior pelo mesmo menu sem tirar nada do lugar na tela de desenho. Se a barra estiver compacta, aumente a largura do editor.",
      pdfcraft:
        "No OCR Verify, compare o texto incorporado com a nova digitalização. Mantenha o número da fatura, selecione o total corrigido e aplique as alterações.",
      hyperframes:
        "Em “Narration”, selecione uma legenda, edite a linha e escolha uma gravação. Ouça as duas gravações e confira se a nova termina antes da próxima deixa. Aplique a alteração para atualizar o texto e o áudio ao mesmo tempo.",
      host: "Um mod para {{app}}",
    },
    community: {
      all: "Tudo",
      official: "Oficial",
      community: "Comunidade",
      originLabel: "Origem",
      shelf: "Mods da comunidade",
      appsShelf: "Aplicativos da comunidade",
      byCreator: "Por {{creator}}",
      revision: "Revisão {{revision}}",
      basicPassedDetail: "Verificações básicas concluídas com sucesso",
      basicFailed: "Verificações básicas falharam",
      basicPending: "Verificações básicas pendentes",
      basicNotRun: "Verificações básicas não executadas",
      aiPassed:
        "A IA não encontrou problemas de segurança evidentes no código.",
      aiFailed: "A verificação com IA do Agent-Native encontrou problemas",
      aiPending: "Verificação com IA do Agent-Native pendente",
      securityChecks: "Verificações de segurança",
      loadingChanges: "Carregando alterações…",
      changesError: "Não foi possível carregar as alterações.",
      viewChanges: "Ver alterações no código",
      howChecksBody:
        "As verificações podem não detectar código malicioso. Um mod pode usar os mesmos arquivos, contas e ferramentas do aplicativo. Removê-lo não desfaz ações anteriores.",
      t3Access:
        "Este mod pode acessar suas conversas, arquivos e ferramentas de agente no T3 Code.",
      accessTitle: "O que esse código pode fazer?",
      accessDescription:
        "O código da comunidade pode alterar qualquer parte do aplicativo. Ele pode ler seus arquivos, executar comandos ou enviar dados pela internet.",
      hostWarning:
        "Só instale se confiar em {{creator}}. Este código não passou por uma análise independente.",
      hostWarningAccess: "Este mod pode usar {{access}} em {{app}}.",
      loading: "Carregando mods da comunidade…",
      appsLoading: "Carregando aplicativos da comunidade…",
      loadError:
        "Os mods da comunidade não estão carregando agora. Os mods oficiais continuam funcionando.",
      loadErrorTitle: "Os mods da comunidade não estão carregando",
      empty: "Nenhum mod da comunidade está listado agora.",
      appsLoadErrorTitle: "Os aplicativos da comunidade não estão carregando",
      appsLoadError:
        "Os aplicativos da comunidade não estão carregando agora. Os aplicativos oficiais continuam funcionando.",
      appsEmpty: "Nenhum aplicativo da comunidade está listado agora.",
      retry: "Tentar novamente",
      share: "Copiar link",
      copied: "Link copiado",
      copyFailed: "Copie o link da barra de endereços.",
      inspect: "Verificar no terminal",
      homepage: "Página do criador",
      source: "Ver código-fonte no GitHub",
    },
    report: {
      button: "Denunciar",
      title: "Denunciar este mod",
      appTitle: "Denunciar este aplicativo",
      body: "Conte o que aconteceu com {{name}}.",
      reasonLabel: "O que está errado?",
      reasonPlaceholder: "Descreva o problema com esta revisão.",
      reasonHint: "Não inclua senhas nem dados privados.",
      send: "Enviar denúncia",
      sending: "Enviando…",
      cancel: "Cancelar",
      done: "Concluído",
      sentTitle: "Obrigado pela denúncia",
      sentBody:
        "Vamos analisar esta revisão. Denunciar não altera sua cópia instalada; remova o mod no Agent-Native se não quiser mantê-lo.",
      appSentBody:
        "Vamos analisar esta denúncia. Sua cópia instalada permanecerá no seu computador até você removê-la.",
      error:
        "Não conseguimos enviar a denúncia. Seu texto continua aqui; tente novamente em instantes.",
      limit:
        "Muitas denúncias agora. Seu texto continua aqui; tente mais tarde.",
    },
    storeName: "Apps e mods",
    discover: "Descobrir",
    openInApp: "Abrir no aplicativo",
    openInAgentNative: "Abrir no Agent-Native",
    seeAllMods: "Ver todos os mods",
    trademarkNotice:
      "Todas as marcas pertencem aos respectivos proprietários. As listagens não implicam afiliação nem endosso.",
    seeAll: "Ver tudo",
    featured: "Apps em destaque",
    creative: "Ferramentas criativas",
    communication: "Comunicação",
    data: "Dados e diagramas",
    media: "Áudio e vídeo",
    popularMods: "Mods populares",
    searchMods: "Buscar mods",
    viewDetails: "Ver",
    linuxOnly: "Somente para Linux",
    overview: "Visão geral",
    sort: "Ordenar por",
    category: "Categoria",
    stars: "Estrelas no GitHub",
    name: "Nome",
    productivity: "Produtividade",
    documents: "Documentos e notas",
    utilities: "Navegadores e utilitários",
    develop: "Desenvolvimento",
    modsShelf: "Mods grátis",
    title: "Apps que se adaptam a cada pessoa.",
    tagline:
      "Apps gratuitos, incluindo apps de código aberto que você pode deixar com a sua cara. Diga ao seu agente de IA o que mudar ou instale mods da comunidade. Funciona com seu plano do Claude ou do ChatGPT.",
    demo: "Instale dois mods no FigCraft e peça ao Claude uma ferramenta para editar só o texto.",
    appsPageTitle: "Apps gratuitos, a maioria de código aberto",
    browseAll: "Ver todos os aplicativos",
    mods: "Mods gratuitos",
    framework:
      "Com o framework Agent-Native, pessoas e agentes usam as mesmas ferramentas e dados para personalizar o aplicativo juntos.",
    download: "Baixar para macOS",
    apps: "Aplicativos",
    reviewHeading: "Análise: {{app}}",
    reviews: "Avaliações",
    intro:
      "Busque o app que você usa para encontrar alternativas gratuitas. A maioria tem código aberto e muitos aceitam mods para adicionar recursos.",
    search: "Buscar aplicativos",
    results: "Resultados",
    more: "Mais aplicativos",
    clear: "Limpar busca",
    make: "Crie um aplicativo com o framework",
    templates: "Comece com um modelo funcional",
    begin: "Primeiros passos",
    all: "Todos os aplicativos",
    get: "Baixar Agent-Native",
    source: "Ver código-fonte",
    builtWith: "Criado com Agent-Native",
    explore: "Explore mais",
    open: "Abrir {{app}}",
    desktop: "Prévia para desktop",
    web: "Aplicativo web",
    project: "Projeto original",
    view: "Ver app",
    sidebarMod: "Fixe conversas e veja respostas rapidamente.",
    pickerMod: "Mostre ao agente qual elemento da página alterar.",
    cornersMod: "Deixe os cantos de botões e campos mais retos.",
    scrollMod: "Agarre as barras de rolagem com mais facilidade.",
    craftTagline: "Alternativa de código aberto ao {{product}}",
    summaries: {
      handy:
        "Dite em qualquer app com reconhecimento de fala no seu computador.",
      openwhispr: "Dite um texto ou transcreva uma gravação no seu computador.",
      yogurt: "Grave chamadas e crie notas de reunião no seu computador.",
      meetily: "Transforme uma gravação de reunião em transcrição e resumo.",
      hex: "Transforme fala em texto offline com o Hex.",
      opendesign: "Fixe comentários em partes específicas de um protótipo.",
      pireel: "Apare clipes, adicione legendas e exporte um MP4.",
      presenton:
        "Crie rascunhos de slides à mão ou com o modelo de IA que preferir.",

      anarlog: "Grave reuniões e faça anotações.",
      kdenlive:
        "Edite vídeos em uma linha do tempo multipista em um Mac com chip da Apple.",
      audacity: "Limpe e corte podcasts, entrevistas e locuções.",
      "chrome-devtools": "Inspecione páginas locais no Chromium.",
      codeedit: "Edite projetos em um editor nativo em Swift.",
      compositor: "Crie pôsteres e edite fotos em camadas no Mac.",
      helio: "Escreva melodias e acordes em uma mesma grade de notas.",
      immich: "Organize fotos e vídeos localmente no Linux x64.",
      lapce: "Edite código em um editor rápido escrito em Rust.",
      rscode:
        "Visual Studio Code reconstruído em Rust, com suas configurações, atalhos e extensões do VS Code.",
      musescore: "Escreva partituras, ouça o resultado e imprima cada parte.",
      opendaw: "Crie batidas e músicas com instrumentos integrados.",
      drawio: "Desenhe fluxogramas e diagramas de rede offline.",
      rustyfiles: "Um gerenciador de arquivos rápido escrito em Rust.",
      storybook: "Visualize e ajuste componentes no seu Storybook local.",
      appflowy: "Planeje projetos com notas e bancos de dados.",
      dbeaver:
        "Explore tabelas, execute SQL e mova dados entre bancos de dados.",
      posthog: "Explore os painéis do seu projeto PostHog.",
      plannotator: "Anote planos e revise alterações.",
      hyperframes:
        "Transforme páginas da web em vídeos que você pode atualizar e reutilizar.",
      clips: "Grave sua tela e compartilhe um tutorial.",
      design: "Transforme um prompt em um protótipo HTML funcional.",
      mail: "Leia e responda e-mails na sua caixa do Gmail.",
      calendar: "Sincronize o Google Agenda que você já usa.",
      "super-productivity":
        "Planeje tarefas e registre o tempo offline, sem conta.",
      readest: "Leia livros digitais, destaque trechos e faça anotações.",
      marimo: "Explore dados em um notebook Python reativo.",
      drawdb: "Crie tabelas de banco de dados e gere SQL.",
      figcraft: "Crie interfaces e protótipos interativos.",
      photocraft: "Edite fotos, máscaras e camadas PSD.",
      vectorcraft: "Desenhe logotipos e ícones ou transforme fotos em formas.",
      filmcraft: "Corte vídeos, mixe o som e adicione legendas.",
      lightcraft: "Compare fotos, escolha as favoritas e ajuste luz e cor.",
      pdfcraft: "Combine PDFs, gire páginas e remova as que não quer.",
      effectcraft: "Anime títulos e combine efeitos visuais em camadas.",
      designcraft: "Diagrame livros, revistas e relatórios.",
      wordcraft: "Escreva relatórios e edite documentos do Word.",
      soundcraft: "Mixe vozes e música até ter um programa pronto.",
      deckcraft: "Edite slides do PowerPoint e ensaie sua apresentação.",
      cadcraft: "Desenhe plantas 2D e adicione cotas precisas a arquivos DXF.",
      gridcraft: "Monte orçamentos e gráficos de vendas em uma planilha.",
      texturecraft: "Pinte texturas em modelos 3D.",
      materialcraft: "Crie com blocos texturas repetíveis para modelos 3D.",
      solidcraft:
        "Projete peças para impressão 3D a partir de esboços com medidas.",
      notecraft: "Escreva e desenhe notas. Suas páginas ficam no app.",
      mailcraft:
        "Experimente e-mails de exemplo ou importe arquivos .eml e .mbox salvos. Em um Mac, o Get cria a edição para Mac.",
      artcraft: "Crie imagens e vídeos com IA.",
      anicraft: "Anime vetores 2D.",
      fontcraft: "Compare e organize fontes.",
      loopcraft: "Programe batidas e arranje músicas.",
      stencilcraft: "Crie moldes para corte.",
      opencode: "Escreva e edite código com o modelo de IA que preferir.",
      t3: "Claude Code e Codex em um só app.",
      excalidraw:
        "Esboce diagramas em um quadro branco com aparência de desenho à mão.",
      mermaid: "Transforme texto em fluxogramas e diagramas de sequência.",
      squoosh: "Comprima imagens e compare a qualidade.",
      jsoncrack: "Explore JSON como um grafo interativo.",
      "actual-budget": "Planeje seu orçamento mensal no seu computador.",
      stackedit: "Escreva Markdown com prévia ao vivo.",
      svgedit: "Desenhe ícones e edite SVG.",
      jspaint:
        "Faça esboços e pixel art com as ferramentas clássicas do Paint.",
      graphviz:
        "Transforme texto DOT em diagramas que se atualizam enquanto você digita.",
      memos: "Faça anotações e encontre-as por tag.",
      "open-webui":
        "Converse com modelos de IA no seu computador ou de um provedor que você conectar.",
      zen: "Um navegador baseado no Firefox com espaços de trabalho e visualizações divididas.",
      syncthing:
        "Mantenha suas pastas sincronizadas com seus outros dispositivos, de forma privada.",
      openslide: "Crie e apresente slides em formato widescreen.",
      brave:
        "Bloqueie anúncios e rastreadores para navegar mais rápido e com mais privacidade.",
      univer: "Ordene listas e calcule totais no Mac.",
      mailspring:
        "Leia o e-mail de várias contas em uma única caixa de entrada rápida.",
      "code-server": "VS Code de código aberto que roda no navegador.",
      zed: "Um editor de código de código aberto e alto desempenho.",
      ghostty: "Um terminal rápido, acelerado por GPU, com interface nativa.",
      openclaw:
        "Um assistente de IA de código aberto no seu próprio computador.",
      markmap: "Transforme tópicos em Markdown em mapas mentais interativos.",
      worldmonitor:
        "Acompanhe notícias e eventos globais em um único mapa ao vivo.",
      openpencil: "Abra arquivos do Figma e edite uma cópia local.",
      sculta: "Modele peças 3D e exporte em GLB, STL ou STEP.",
      comfyui: "Salve e reutilize as etapas por trás de uma imagem de IA.",
      pixelorama: "Desenhe pixel art e anime sprites quadro a quadro.",
      opencut:
        "Edite vídeo em uma linha do tempo, com os arquivos no seu dispositivo.",
    },
  },
  siteContent: {
    articlesMetaTitle: "Guias práticos para trabalhar com agentes de IA",
    articlesPage: "Página {{page}}",
    recipeWhen: "Quando",
    howOften: "Com que frequência",
    filterRole: "Função",
    filterAll: "Todas",
    filterEngineering: "Engenharia",
    filterProduct: "Produto",
    filterDesign: "Design",
    filterMarketing: "Marketing",
    filterRevops: "RevOps",
    filterSales: "Vendas",
    filterFounders: "Fundadores",
    filterFinance: "Finanças",
    filterEmpty: "Nenhum caso de uso corresponde a esses filtros.",
    filterClear: "Limpar filtros",
    browseArticles:
      "Ou explore os {{articles}} para encontrar modelos e tutoriais.",
    articlesLink: "artigos",
    whatYouUse: "O que você usa",
    usedFor: "Para",
    whereItBreaks: "Onde falha",
    updatedDate: "Atualizado em {{date}}",
    publishedDate: "Publicado em {{date}}",
    useCases: "Casos de uso",
    useCasesDescription: "Páginas para tarefas recorrentes, por app",
    useCasesTitle:
      "Trabalho recorrente, feito com um app Agent-Native e seu agente de IA",
    useCasesIntro:
      "Escolha o trabalho que você faz repetidamente, ou explore os {{articles}} para encontrar modelos e tutoriais.",
    articles: "Artigos",
    articlesIntro:
      "Experimentos com ferramentas de programação com IA e ajuda passo a passo com as reuniões, relatórios e apresentações que você faz toda semana.",
    articleCount_one: "{{count}} artigo",
    articleCount_many: "{{count}} de artigos",
    articleCount_other: "{{count}} artigos",
    copyPage: "Copiar página",
    enlargeImage: "Ampliar imagem",
    closeImage: "Fechar imagem",
    copyPrompt: "Copiar prompt",
    promptHint: "Cole o prompt na caixa de prompt do {{app}}.",
    copyLink: "Copiar link",
    copied: "Copiado",
    copyFailed: "Não foi possível copiar. Tente novamente.",
    breadcrumb: "Caminho de navegação",
    readTime_one: "{{count}} min de leitura",
    readTime_many: "{{count}} min de leitura",
    readTime_other: "{{count}} min de leitura",
    partOf: "Parte de:",
    moreArticles: "Mais artigos de {{category}}",
    genericMore: "Mais artigos",
    showMore: "Mostrar mais artigos",
    topics: {
      clips:
        "Gravações de tela, reuniões e ditado que seu agente de IA pode usar",
      design: "Protótipos interativos com seu agente de IA",
      slides: "Apresentações alinhadas à marca com seu agente de IA",
      plans: "Planos visuais e resumos para seu agente de programação com IA",
      analytics: "Perguntas em linguagem natural, gráficos e painéis",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable:
        "Não foi possível confirmar se a IA está pronta.",
    },
    common: { retry: "Tentar novamente" },
  },
  language: {
    label: "Idioma",
    system: "Sistema",
    systemDescription: "Usar o idioma do navegador",
    suggestionTitle: "Ler esta página em {{language}}?",
    suggestionDescription: "O idioma do seu navegador é {{language}}.",
    suggestionSwitch: "Mudar para {{language}}",
    suggestionKeepEnglish: "Manter em inglês",
  },
  header: {
    docs: "Documentos",
    templates: "Apps",
    download: "Baixar",
    skills: "Habilidades",
    searchAria: "Pesquisar na documentação",
    searchPlaceholder: "Pesquisar docs...",
    askAssistant: "Perguntar à IA",
    toggleNavigation: "Alternar menu de navegação",
    copyLogoSvg: "Copiar SVG do logotipo",
    copyWordmark: "Copiar logotipo textual",
    brandAssets: "Recursos da marca",
    tryNow: "Experimente agora",
  },
  footer: {
    download: "Baixar",
    pricing: "Preços",
    brand: "Marca",
    privacy: "Privacidade",
    terms: "Termos",
  },
  feedback: {
    gradeRule:
      "A nota exige 3 relatos de quem usou o app. De 3 a 9, a amostra é pequena. Com menos de 3, as opiniões não entram na nota geral.",
    fileRule:
      "Usamos arquivos publicados por outras pessoas. Quando não há projetos publicados em um formato, criamos dez no app original e informamos isso.",
    smallSample: "amostra pequena",
    noPublic: "Ainda não há avaliações públicas",
    onlyOne: "Só há 1 avaliação pública",
    onlyTwo: "Só há 2 avaliações públicas",
    label: "Comentários",
    placeholder: "Conte o que deixaria esta documentação melhor.",
    love: "Os usuários adoram",
    miss: "Do que os usuários sentem falta",
    barPositive: "positivo",
    barMixed: "misto",
    barNegative: "negativo",
    title: "O que as pessoas dizem sobre {{name}}",
    from: "De {{sources}}",
    sourcesMethod: "Metodologia e fontes",
    evidence: "Ler os relatos",
    countedOne:
      "O relato de uma pessoa. Uma nota precisa de {{reportsNeeded}}.",
    countedMany:
      "{{count}} relatos em primeira mão. Uma nota precisa de {{reportsNeeded}}.",
    reportsCount: "{{total}} relatos",
    reportsCountOne: "{{total}} relato",
    twoRecent:
      "Encontramos dois relatos recentes em primeira mão, insuficientes para dar uma nota.",
    mobileReports:
      "Dos {{total}} relatos, {{mobile}} são sobre o aplicativo para iPhone e iPad.",
    newerOnComputer:
      "Os relatos sobre iPhone e iPad são os mais antigos. Os mais novos são em sua maioria sobre o uso no computador ou na web.",
    macLaunch:
      "Os dois relatos negativos são de pessoas cujo Mac não conseguiu abrir o app (macOS Sequoia).",
    alternativeToSince2023:
      "Os relatos do AlternativeTo são de 2023 em diante.",
    ownVideo: "Contado a partir de comentários no nosso próprio vídeo.",
    rustyFilesPlatforms:
      "Dos 92 relatos, 35 vieram de usuários do Windows e um de quem usou o RustyFiles tanto no Windows quanto no Mac. Os outros 56 não informaram o sistema. Por isso, os relatos dizem pouco sobre a versão para Mac.",
    trackerVerdicts:
      "A maioria destes relatos vem do próprio rastreador do projeto no GitHub, aonde as pessoas vão principalmente com problemas. Relatos de travamentos e bugs sem uma opinião geral não são contados.",
    trackerEarly:
      "A maioria destes relatos vem do próprio rastreador do projeto no GitHub, aonde as pessoas vão principalmente com problemas. Relatos de travamentos e bugs sem uma opinião geral não são contados. Eles tratam de versões iniciais, em geral 0.1 a 0.4, de novembro e dezembro de 2026.",
    noneFound: "Não encontramos relatos em primeira mão para dar uma nota.",
    designSearch:
      "Não encontramos relatos recentes em primeira mão de pessoas de fora da equipe do Agent-Native.",
    noReports: "Nenhum relato contado nesta amostra.",
    fewReports: "Uma nota precisa de {{reportsNeeded}} relatos.",
  },
  demoVideo: {
    visualPlanningAria: "Demonstração de planejamento visual do Agent-Native",
  },
  docBlocks: {
    blockLabel: "Bloco {{alias}}",
    unknownBlockType: "tipo de bloco desconhecido",
  },
  theme: {
    light: "claro",
    dark: "escuro",
    toggle: "Alternar tema",
    label: "Tema: {{theme}}",
  },
  docs: {
    app: "App",
    navigateAria: "Navegar pelos docs",
    pages: "Páginas",
    onThisPage: "Nesta página",
    copyMarkdown: "Copiar doc como Markdown",
    copiedMarkdown: "Markdown copiado",
    copyMarkdownError: "Não foi possível copiar Markdown",
    previous: "Anterior",
    next: "Próximo",
    draftLabel: "Rascunho",
    draftDescription:
      "Esta página está em andamento. O conteúdo pode estar incompleto ou sujeito a alterações antes da publicação.",
    translationLabel: "Traduzido automaticamente",
    translationDescription:
      "Esta página foi traduzida automaticamente e pode não ser totalmente precisa.",
    translationViewOriginal: "Ver o original em inglês",
  },
  search: {
    dialogLabel: "Pesquisar",
    placeholder: "Pesquisar…",
    empty: "Pesquise apps, mods e documentação",
    loading: "Pesquisando na documentação…",
    toggleChatSidebar: "Alternar barra lateral do chat",
    loadError: "A busca não pôde ser carregada. Tente novamente.",
    retry: "Tentar novamente",
    noResults: 'Nenhum resultado para "{{query}}"',
    browseAllDocs: "Ver todos os docs",
    navigate: "navegar",
    open: "abrir",
    close: "fechar",
  },
  agent: {
    emptyState: "Pergunte qualquer coisa sobre Agent-Native",
    suggestionGettingStarted: "Como começo com Agent-Native?",
    suggestionActions: "Como as actions funcionam?",
    suggestionPolling: "Explique o modelo de sincronização por polling",
    suggestionDeploy: "Como faço deploy em produção?",
  },
  errors: {
    loadingLatest: "Carregando a versão mais recente...",
    notFoundTitle: "Página não encontrada",
    notFoundBody: "A página que você procura não existe ou foi movida.",
    goHome: "Ir para o início",
    refresh: "Atualizar a página",
    readDocs: "Ler a documentação",
    genericTitle: "Algo deu errado",
    genericBody: "Ocorreu um erro inesperado.",
    sendFeedback: "Enviar feedback",
    feedbackPlaceholder:
      "Descreva o que aconteceu antes deste erro do Docs aparecer.",
    openGitHubIssue: "Abrir issue no GitHub",
  },
  home: {
    hero: {
      titleLine1: "O framework para",
      titleAccent: "apps agentic",
      body: "Não escolha entre apps e agents. As apps Agent-Native são as duas coisas.",
      primaryCta: "Testar uma app",
      secondaryCta: "Ler a documentação",
    },
    code: {
      quickStartComment: "Crie uma app com um comando",
      skillInstallComment:
        "Adicione planejamento Agent-Native a um coding agent que você já usa",
      frameworkComment: "Um action impulsiona agent, UI, HTTP, MCP, A2A e CLI.",
      frameworkDescription: "Diga olá a partir do app-agent loop local.",
    },
    actionSurface: {
      eyebrow: "Profundamente agentic, não IA colada por fora",
      title: "Uma action abre toda a superfície",
      body: "Defina uma operação uma vez. O Agent-Native transforma isso em ação de UI, ferramenta do agent, endpoint HTTP, superfície MCP/A2A, comando CLI, verificação de permissão e trilha de auditoria.",
      buildAction: "Criar uma action",
      benefits: {
        oneActionDefinition: {
          title: "Uma definição de action",
          body: "UI, agent, HTTP, MCP, A2A e CLI chamam a mesma operação.",
        },
        scopedByDefault: {
          title: "Escopo por padrão",
          body: "Auth, compartilhamento, governança e audit logs acompanham o trabalho.",
        },
        headedOrHeadless: {
          title: "Apps, automações e agents",
          body: "Rode a mesma operação a partir de chat, UI, jobs agendados, filas, agents externos ou scripts.",
        },
        contextRichInput: {
          title: "Entrada rica em contexto",
          body: "Chat, voz, skills, instruções e estado da UI ficam no ciclo.",
        },
        openAgentProtocols: {
          title: "Protocolos abertos de agent",
          body: "A2A, MCP, MCP apps e agents externos são primitivas do framework.",
        },
        observableByDesign: {
          title: "Observável por design",
          body: "Traces, evals, feedback e histórico de auditoria tornam o trabalho do agent inspecionável.",
        },
      },
    },
    modules: {
      pageEyebrow: "Framework modular",
      title: "Módulos integrados para apps agentic",
      body: "Peças verificadas por humanos para partes de produção que agents não deveriam inventar do zero. Use como estão, inspecione o código-fonte ou troque o módulo quando sua app precisar de algo diferente.",
      pageBody:
        "O Agent-Native traz peças verificadas por humanos para o trabalho de produção que agents não deveriam improvisar. Use como estão, inspecione o código-fonte ou troque o módulo quando seu produto precisar de algo diferente.",
      viewAll: "Ver todos os módulos",
      browseApps: "Explorar apps criadas com módulos",
      items: {
        autoStateSyncing: {
          title: "Sincronização automática de estado",
          body: "Mudanças do agent atualizam a UI, e o estado da UI continua visível para o agent sem outra ponte.",
        },
        actions: {
          title: "Ações",
          body: "Defina o trabalho uma vez e use pela UI, agent, HTTP, MCP, A2A e CLI.",
        },
        sqlStateOrm: {
          title: "Estado PostgreSQL e ORM",
          body: "Dados duráveis da app, estado da aplicação, migrações e esquemas PostgreSQL/PGlite.",
        },
        dbAdmin: {
          title: "Admin de banco de dados",
          body: "Esquemas legíveis por agents, superfícies de consulta, migrações e ferramentas admin sem back office próprio.",
        },
        authGovernance: {
          title: "Auth e governança",
          body: "Login, organizações, multi-tenancy, permissões, aprovações e hooks de política.",
        },
        sharing: {
          title: "Compartilhamento",
          body: "Links compartilhados, acesso com escopo, recursos públicos ou privados, comentários e superfícies de revisão.",
        },
        realtimeCollaboration: {
          title: "Colaboração em tempo real",
          body: "Edição multiusuário, presença ao vivo, UI otimista e reconciliação apoiada pelo servidor.",
        },
        agentInteroperability: {
          title: "Interoperabilidade de agents",
          body: "A2A, MCP, MCP apps, agents externos, harness agents e passagens entre apps.",
        },
        automationsQueues: {
          title: "Automações e filas",
          body: "Trabalho acionado por eventos, tarefas agendadas, execuções em background e mutations confiáveis.",
        },
        agentUiSurface: {
          title: "Superfície de UI do agent",
          body: "Chat, skills, instruções, UI generativa, entrada por voz e contexto visível ao agent.",
        },
        observability: {
          title: "Observabilidade",
          body: "Traces, evals, feedback, experimentos e prova do que os agents disseram ter feito.",
        },
        workspaces: {
          title: "Workspaces",
          body: "Apps agentic componíveis que se descobrem e coordenam por A2A.",
        },
        sourceOwnership: {
          title: "Posse do código-fonte",
          body: "Docs e código ficam onde agents podem inspecionar, possuir, ejetar, corrigir ou substituir.",
        },
        auditLogs: {
          title: "Logs de auditoria",
          body: "Um registro durável de mudanças humanas e de agents, limitado aos recursos que usuários podem acessar.",
        },
      },
    },
    framework: {
      title: "O framework para apps agent-native",
      body1:
        "Agent-Native é um framework open source para construir agentic applications: comece com Chat, defina actions compartilhadas e depois adicione UI, jobs e colaboração ao redor do mesmo estado.",
      body2:
        "Use PGlite local ou PostgreSQL hospedado, seu provedor de hospedagem, stack de modelos e código da app.",
      cta: "Ler o guia do framework",
      primitives: {
        actions: {
          title: "Ações",
          description:
            "Defina o trabalho uma vez. Use-o a partir de agent, UI, API, MCP e A2A.",
        },
        sharedState: {
          title: "Estado compartilhado",
          description:
            "O estado da app com suporte em SQL mantém pessoas, agents e sessões em sincronia.",
        },
        agentRuntime: {
          title: "Runtime de agent",
          description:
            "O app-agent loop, tools, skills, memory, jobs e observabilidade são entregues juntos.",
        },
        postgresSpecific: {
          title: "Específico de PostgreSQL",
          description:
            "Use os auxiliares de esquema PostgreSQL da estrutura com PGlite local ou Postgres hospedado em qualquer host compatível com Nitro.",
        },
      },
    },
    templates: {
      title: "Experimente uma app Agent-Native",
      eyebrow: "Comece com uma app funcional e deixe o agente evoluí-la.",
      cta: "Ver apps",
    },
    skills: {
      title: "Experimente com um skill",
      body: "Adicione planejamento visual e PR recaps ao Claude Code, Codex, Cursor, Pi, OpenCode ou VS Code com um comando.",
      planBody:
        "Planos revisáveis com diagramas, wireframes, mapas de arquivos e comentários antes de mudanças no código.",
      recapBody:
        "Um resumo visual de um PR ou diff para que reviewers vejam o formato antes das linhas brutas.",
      cta: "Explorar o Skills Guide",
    },
    connected: {
      title: "Agents e UI totalmente conectados",
      body: "O agent e a UI são cidadãos iguais do mesmo sistema. Cada action funciona nos dois sentidos: clique ou peça.",
      tabs: {
        agentSees: {
          title: "O agent vê tudo",
          description:
            "Ele pode ler e atualizar qualquer UI, qualquer dado e qualquer estado da aplicação.",
        },
        uiTalks: {
          title: "A UI conversa com o agent",
          description:
            "Botões, formulários e workflows enviam conteúdo estruturado ao agent, criando fluxos guiados que passam pelo agent, incluindo skills, rules e instructions.",
        },
        agentUpdates: {
          title: "O agent atualiza seu próprio código",
          description:
            "Ele pode modificar a própria app para mudar features e funcionalidade. Suas tools melhoram com o tempo.",
        },
        everything: {
          title: "Tudo funciona nos dois sentidos",
          description:
            "Cada action disponível na UI também está disponível para o agent. Você pode clicar para fazer algo ou pedir ao agent que faça.",
        },
      },
    },
    comparison: {
      titleLine1: "Não escolha entre apps ou agents.",
      titleAccent: "Apps agent-native são os dois.",
      columns: {
        saas: "Ferramentas SaaS",
        agents: "Agentes AI brutos",
        internal: "Ferramentas internas",
        native: "App Agent-Native",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "Personalização",
        ownership: "Propriedade",
      },
      cells: {
        polishedButRigid: "Polidas, mas rígidas",
        none: "Nenhuma",
        mixedQuality: "Qualidade irregular",
        fullUi: "UI completa, personalize e pronto",
        boltedOn: "Acoplada depois",
        powerful: "Poderosa",
        shallowlyConnected: "Conexão superficial",
        agentFirst: "Agent-first, integrada",
        cant: "Não dá",
        instructionsAndSkills: "Instructions e skills",
        fullHighMaintenance: "Completa, mas com alta manutenção",
        agentModifies: "Agent modifica a app",
        rented: "Alugada",
        somewhatYours: "Em parte sua",
        youOwnCode: "O código é seu",
      },
    },
    quickStart: {
      title: "Comece com um comando",
      body: "Um comando cria uma app local chat-first com suporte em actions, durable threads e PGlite. Use `--headless` apenas para workflows automation-first sem UI no navegador ainda.",
    },
    finalCta: {
      title: "Software feito para a era agentic",
      body: "Comece com um comando ou um durable action, rode pelo app-agent loop e depois expanda para UI, jobs e colaboração sem reescrever a operação. Open source. Cloneable SaaS. Seu.",
      primaryCta: "Testar uma app",
      secondaryCta: "Ler a documentação",
      githubCta: "Ver no GitHub",
    },
    batteries: {
      titleLine1: "Tudo incluído,",
      titleLine2: "testado em produção",
      body: "Em vez de começar de um prompt vazio e código improvisado, o Agent-Native dá aos agentes componentes testados e boas práticas para criar software real.",
      browseToolkits: "Explorar toolkits",
    },
    featureCloud: {
      notifications: "Notificações",
      recurringJobs: "Jobs recorrentes",
      actions: "Ações",
      agentTeams: "Equipes de agentes",
      monorepos: "Monorepositórios",
      permissions: "Permissões",
      rbac: "RBAC",
      organizations: "Organizações",
      workspaceSecrets: "Segredos do workspace",
      docsSearch: "Busca em docs",
      sourceSearch: "Busca no código",
      contextAwareness: "Consciência de contexto",
      observability: "Observabilidade",
      realtimeSync: "Sincronização em tempo real",
      sqlState: "Estado SQL",
      multiTenancy: "Multilocação",
      dataLoaders: "Carregadores de dados",
      liveQueries: "Consultas ao vivo",
      agentInstructions: "Instruções do agente",
      providerGrants: "Subsídios de provedores",
      comments: "Comentários",
      reviewLinks: "Revisar links",
      privacyControls: "Controles de privacidade",
      skills: "Habilidades",
      security: "Segurança",
      auditLogs: "Registros de auditoria",
      workspaces: "Espaços de trabalho",
      voiceInput: "Entrada de voz",
      mcpApps: "MCP aplicativos",
      generativeUi: "UI generativa",
      toolCalls: "Chamadas de ferramentas",
      agentSidebar: "Barra lateral do agente",
      sharedActions: "Ações compartilhadas",
      uiSurfaces: "UI superfícies",
      i18n: "i18n",
      mcpAuth: "MCP Autenticação",
      battleTestedComponents: "Blocos testados",
      mcpA2a: "MCP + A2A",
      externalAgents: "Agentes externos",
      a2aHandoffs: "A2A transferências",
      humanHandoff: "Transferência humana",
      agentContext: "Contexto do agente",
      durableResume: "Retomada durável",
      extensions: "Extensões",
      sharingPrivacy: "Compartilhamento e privacidade",
      realTimeCollaboration: "Colaboração em tempo real",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "Servidores MCP",
      scopedAccess: "Acesso com escopo",
      dbAdapters: "Adaptadores de banco de dados",
      auth: "Autenticação",
      approvals: "Aprovações",
      automations: "Automações",
      governance: "Governança",
      jobs: "Empregos",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "Execuções em segundo plano",
      rateLimits: "Limites de taxa",
      queues: "Filas",
      cronSchedules: "Cronogramas",
      analytics: "Analises",
      experiments: "Experimentos",
      feedbackLoops: "Ciclos de feedback",
      fileUploads: "Uploads de arquivos",
      evals: "Avaliações",
      templates: "Apps",
      providerApis: "Provedor APIs",
      agentWebSurfaces: "Superfícies da Web do agente",
      templateSkills: "Habilidades de app",
      oneClickForks: "Criação de app com um clique",
      localFileMode: "Modo de arquivo local",
      memory: "Memória",
      webhooks: "Webhooks",
      http: "HTTP",
      selfEditingCode: "Código de autoedição",
      cli: "CLI",
      crossAppSso: "Entre aplicativos SSO",
      schemaMigrations: "Migrações de esquema",
      hostedDeploys: "Implantações hospedadas",
      environmentSetup: "Configuração do ambiente",
      oauthCallbacks: "retornos de chamada OAuth",
      exports: "Exportações",
      dashboards: "Painéis",
    },
  },
  common: {
    copied: "Copiado",
    copyFailed: "Falha ao copiar",
    copyCommand: "Copiar comando",
    copyCode: "Copiar código",
    tryIt: "Experimentar",
    customizeIt: "Personalizar",
    editOnline: "Editar online",
    runLocally: "Executar localmente",
    viewDocs: "Ver docs",
    source: "Fonte",
    readDocs: "Leia os documentos",
    signIn: "Entrar",
    tryTemplateFree: "Experimente {{name}} grátis",
    designForFree: "Crie de graça",
    recordForFree: "Grave de graça",
    getStarted: "Começar",
    freeAndOpenSource: "100% grátis • código aberto",
    viewAllApps: "Ver todos os apps",
  },
  homepage: {
    apps: {
      title: "Apps criados com Agent-Native",
      compare: "Comparar com Next.js, Remix e Astro",
    },
    hero: {
      title: "O framework para apps que se adaptam a cada usuário",
      bodyLine1:
        "Com mods, cada pessoa pode deixar qualquer parte do seu app do jeito dela.",
      bodyLine2: "Traga seu próprio LLM. Implante em qualquer lugar.",
      tryAnApp: "Experimentar um app",
    },
    install: {
      copyCommand: "Copiar comando de instalação",
    },
    mods: {
      title: "Personalize qualquer coisa com mods",
      body: "Compartilhe o código do seu app, e as pessoas podem mudar a aparência, reorganizar tudo e adicionar recursos em que você nunca pensou. Elas descrevem o que querem a um agente de IA ou adicionam um mod feito por outra pessoa. Um mod muda o código do próprio app, então qualquer parte pode ser alterada.",
      link: "Como criar um mod",
      original: "O app de calendário original",
      versions: {
        family: "Calendário para uma família",
        freelancer: "Calendário para freelancers",
        day: "Calendário para ver um dia de cada vez",
      },
    },
    actions: {
      title: "Uma Action alimenta cada superfície",
      bodyLine1: "Defina uma capacidade uma vez com defineAction().",
      bodyLine2:
        "Seu agente, a UI, os clientes HTTP e as integrações usam o mesmo código.",
      diagramAlt:
        "Uma Action alimenta UI, MCP, chat do agente, A2A, HTTP API e CLI",
    },
    builtIn: {
      title: "Tudo o que seu agente precisa",
      body: "UI, contexto, dados, permissões e infraestrutura, já conectados entre si.",
      pillars: {
        screens: {
          title: "UI completa",
          body: "Dê aos usuários telas familiares para navegar, editar e revisar trabalho.",
        },
        agentChat: {
          title: "Chat de agente incorporado",
          body: "Deixe os usuários delegarem trabalho, fazerem perguntas e revisarem resultados na mesma UI.",
        },
        sharedState: {
          title: "Estado de aplicação compartilhado",
          body: "O agente sabe o que os usuários estão vendo, selecionando e editando.",
        },
        sharedSql: {
          title: "Dados PostgreSQL compartilhados",
          body: "Usuários e agentes leem e atualizam a mesma fonte de verdade.",
        },
        skillsMemory: {
          title: "Habilidades e memória",
          body: "Dê aos agentes expertise reutilizável e contexto persistente.",
        },
        automations: {
          title: "Automações",
          body: "Execute trabalho do agente automaticamente por horários ou eventos.",
        },
        agentTeams: {
          title: "Equipes de agentes",
          body: "Delegue trabalho a agentes especializados no mesmo workspace ou entre agentes conectados.",
        },
        auth: {
          title: "Autenticação e organizações",
          body: "Login, contas de usuário e associação a organizações já vêm integrados.",
        },
        sharing: {
          title: "Compartilhamento e permissões",
          body: "Controle quem pode ver, comentar, editar ou gerenciar o que é compartilhado.",
        },
      },
    },
    stack: {
      title: "Traga sua própria stack",
      body: "Agent-Native é TypeScript de código aberto. Escolha seu modelo, banco de dados PostgreSQL e hospedagem, e mantenha o código da aplicação no seu repositório.",
      integrations: "Ver todas as integrações",
    },
    showcase: {
      scrollLeft: "Rolar apps para a esquerda",
      scrollRight: "Rolar apps para a direita",
    },
    bottomCta: {
      title: "Crie seu primeiro app",
      body: "O agente e a UI compartilham as mesmas capacidades. Traga seu próprio LLM e implante em qualquer lugar.",
    },
    footer: {
      tagline: "Apps que se adaptam a cada pessoa.",
      framework: "Framework",
      resources: "Recursos",
      community: "Comunidade",
      company: "Empresa",
      overview: "Visão geral",
      docs: "Documentação",
      download: "Baixar",
      apps: "Apps",
      privacyPolicy: "Política de Privacidade",
      saasTerms: "Termos de SaaS",
      legalResources: "Recursos jurídicos",
    },
  },
  gettingStarted: {
    tabs: {
      label: "Escolha como criar",
      local: "Criar localmente",
      localDescription: "Use a CLI para criar no seu computador.",
      cloud: "Criar na nuvem",
      cloudDescription: "Crie no navegador com o Builder.io.",
    },
    cloud: {
      intro:
        "Crie os mesmos aplicativos sem instalar nada. Descreva o que você quer e o agente escreve e executa o código em um espaço de trabalho hospedado pelo Builder.",
      stepOneTitle: "Crie uma conta no Builder",
      stepOneBody:
        "Use sua conta do Builder para criar no navegador. Comece gratuitamente, sem precisar fornecer chaves de API.",
      stepTwoTitle: "Envie seu prompt",
      stepTwoBody:
        "Descreva em linguagem simples o que você quer criar e o agente fará isso por você.",
      stepThreeTitle: "Publique",
      stepThreeBody:
        "Quando estiver pronto, publique seu agente e sua UI com um clique no Builder.",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "E-mail",
        description: "Leia e responda e-mails na sua caixa do Gmail.",
      },
      calendar: {
        name: "Calendário",
        description: "Sincronize o Google Agenda que você já usa.",
      },
      content: {
        name: "Documentos",
        description: "Sincronize páginas do seu workspace do Notion.",
      },
      "team-chat": {
        name: "Chat da equipe",
        description: "Conecte o workspace do Slack da sua equipe.",
      },
      design: {
        name: "Design",
        description: "Transforme uma ideia em um protótipo interativo.",
      },
      clips: {
        name: "Clips",
        description: "Grave sua tela e compartilhe a demonstração.",
      },
    },
    title: "Aplicativos de código aberto e nativos do agente que você possui",
    eyebrow: "Comece com uma app funcional e deixe o agente evoluí-la.",
    body: "Você pode personalizar tudo.",
    firstPartyTitle: "Criados pelo Agent-Native",
    downloadDesktopApp: "Baixar o aplicativo para desktop",
    legacyApps: "Apps antigas",
    community:
      "Quer uma app em branco? Comece do zero com o guia do framework.",
    createYourOwn: "Começar do zero",
    communityTitle: "Aplicativos da comunidade",
    communityDescription:
      "Descubra aplicativos mantidos por seus autores. Experimente uma versão hospedada quando disponível ou veja o código-fonte e personalize por conta própria.",
    submitCommunityTemplate: "Enviar um aplicativo",
    communityEmpty:
      "As inscrições da comunidade estão abertas. Publique um aplicativo Agent-Native focado e envie-o para o catálogo.",
    publishGuide: "Ler o guia de publicação",
    communityTrust:
      "Aplicativos da comunidade são código de terceiros. Revise o código-fonte, a licença, as dependências e os scripts de instalação antes de executá-los.",
    copyCommunityInstallCommand: "Copiar comando de instalação",
    viewRepository: "Ver repositório",
    tryCommunityDemo: "Experimentar demo",
    customizeDescription: "Use este app como ponto de partida.",
    customizeOnline: "Online",
    customizeOnlineBadge: "Entrar na lista de espera",
    customizeLocally: "Local",
    newerAppNote:
      "O app para desktop abre uma versão mais recente do {{name}}, separada deste modelo.",
    communityNew: "Novo",
    communityComingSoon: "Em breve",
    communityGithubStars: "{{count}} estrelas no GitHub",
    tryCommunityApp: "Experimentar aplicativo",
    viewCommunitySource: "Ver código-fonte",
    communityEyebrow: "Aplicativo da comunidade",
    communityScreenshots: "Capturas de tela",
    previousScreenshot: "Captura anterior",
    nextScreenshot: "Próxima captura",
    communityNoScreenshots: "As capturas aparecerão aqui após a revisão.",
    communityScreenshotAlt: "Captura {{index}} de {{name}}",
    communityNoHostedVersion:
      "Uma versão hospedada estará disponível em breve. Acompanhe o desenvolvimento pelo código-fonte.",
    communitySubmissionTitle: "Compartilhe um aplicativo da comunidade",
    communitySubmissionDescription:
      "Conte onde encontrar seu aplicativo e o que ele faz. Revisaremos os detalhes antes de publicar a listagem.",
    communitySubmissionName: "Nome do aplicativo",
    communitySubmissionNamePlaceholder: "Central de suporte ao cliente",
    communitySubmissionUrl: "URL do aplicativo",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "Descrição",
    communitySubmissionDescriptionPlaceholder:
      "O que o aplicativo faz e para quem ele é?",
    communitySubmissionRepository: "Repositório do GitHub (opcional)",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "Capturas de tela (opcional)",
    communitySubmissionScreenshotsPlaceholder: "Solte até 5 imagens aqui",
    communitySubmissionScreenshotDropHint:
      "PNG, JPG ou WebP. Máximo de 1,5 MB cada.",
    communitySubmissionScreenshotSlot: "Captura {{index}}",
    communitySubmissionScreenshotsAdd: "Adicionar capturas",
    communitySubmissionScreenshotsCount: "{{count}} / 5 selecionadas",
    communitySubmissionScreenshotRemove: "Remover captura {{index}}",
    communitySubmissionSubmit: "Enviar aplicativo",
    communitySubmissionReady:
      "Obrigado. Vamos revisar seu aplicativo antes de publicá-lo.",
    communitySubmissionNameError: "Insira um nome para o aplicativo.",
    communitySubmissionDescriptionError: "Adicione uma descrição curta.",
    communitySubmissionUrlError: "Insira um link válido, como example.com.",
    communitySubmissionRepositoryError:
      "Insira um link de repositório do GitHub.",
    communitySubmissionScreenshotsError:
      "Use imagens PNG, JPG ou WebP de até 1,5 MB cada, com no máximo 5 imagens.",
    communitySubmissionSubmitError:
      "Não foi possível enviar agora. Verifique os campos destacados e tente novamente.",
    communitySubmissionSubmitting: "Enviando…",
  },
  buildFromScratch: {
    title: "Criar do zero",
    description:
      "Comece com o guia do framework ou crie online com o agente de programação em nuvem da Builder.io.",
    readDocs: "Ler a documentação",
    buildOnline: "Criar online",
    popoverTitle: "Criar no navegador",
    popoverBody:
      "Gere rapidamente apps agent-native na nuvem com a Builder.io.",
    waitlistBody:
      "A Builder.io pode iniciar e personalizar um app agent-native na nuvem — com actions, auth, estado SQL e chat do agente. Entre na lista de espera para acesso antecipado.",
    emailLabel: "Email",
    emailPlaceholder: "voce@empresa.com",
    joinWaitlist: "Entrar na lista de espera",
    joining: "Entrando…",
    joined:
      "Você está na lista de espera. Enviaremos um email quando o acesso para criar online abrir.",
    invalidEmail: "Insira um endereço de email válido.",
    submitError: "Não foi possível entrar na lista de espera. Tente novamente.",
    waitlistUnavailable:
      "As inscrições na lista de espera ainda não estão disponíveis neste ambiente. Tente o site de documentação hospedado.",
    launchBuilder: "Abrir o Builder",
    newAppPrompt: "Crie um novo app Agent-Native.",
    customizeTemplatePrompt:
      "Personalize o modelo Agent-Native {{template}} para o meu fluxo de trabalho.",
  },
  templateCard: {
    pasteIntoTerminal: "Cole em seu terminal.",
    newToCli: "Novo no CLI?",
    screenshotAlt: "Captura de tela do app {{name}}",
  },
  templateDetail: {
    allTemplates: "Todos os apps",
    notFoundMetaTitle: "App não encontrado — Agent-Native",
    notFoundTitle: "App não encontrado",
    notFoundBody:
      "Navegue no catálogo de apps para encontrar um aplicativo disponível.",
    badge: "Agent-Native {{name}}",
    title: "App {{name}}",
  },
  templates: {
    clips: {
      replaces: "Substitui ou amplia Loom, Granola e Wisprflow",
      description:
        "Grava sua tela, reuniões e notas de voz para que os agentes entendam o que aconteceu e tomem providências.",
    },
    plan: {
      replaces:
        "Modo de plano visual para Codex, Claude Code e agentes de código",
      description:
        "Instale planejamento visual como skill apoiada por app. Seu agente de código pode abrir planos estruturados com diagramas, wireframes, protótipos, anotações, comentários e links de revisão compartilháveis.",
    },
    design: {
      replaces: "Estúdio de design da Agent-Native",
      description:
        "Transforma prompts em designs interativos que seguem seu sistema de design enquanto o agente refina cada tela com seu feedback.",
    },
    content: {
      replaces: "Substitui ou aumenta Obsidian por MDX, Notion, Google Docs",
      description:
        "Trabalha com seus documentos enquanto um agente escreve com sua voz, cria conteúdo interativo e publica no seu site.",
    },
    slides: {
      replaces: "Substitui ou aumenta Google Slides, Pitch",
      description:
        "Cria apresentações editáveis e alinhadas à sua marca a partir de prompts ou slides existentes, que um agente pode criar, editar e refinar.",
    },
    analytics: {
      replaces: "Alternativa de código aberto ao Amplitude e ao FullStory",
      description:
        "Conecta seus dados para que um agente responda perguntas em linguagem simples e transforme os resultados em gráficos e painéis.",
    },
    mail: {
      replaces: "Substitui ou aumenta Superhuman, Gmail",
      description:
        "Uma caixa de entrada pensada para o teclado, onde um agente prioriza e-mails, redige respostas, resume conversas e acompanha pendências.",
    },
    forms: {
      replaces: "Substitui ou aumenta Typeform, Google Forms",
      description:
        "Construtor de formulários nativo do agente. Gere formulários a partir de um prompt, edite campos visualmente ou de forma conversacional e envie envios para Slack, Discord, Google Sheets ou webhooks.",
    },
    assets: {
      replaces:
        "Substitui ou aumenta DAMs, bibliotecas de ativos de marca e geradores de mídia AI",
      description:
        "Oferece aos agentes uma biblioteca compartilhada de diretrizes, imagens e vídeos da marca para criar e escolher mídias alinhadas em seus apps.",
    },
    calendar: {
      replaces: "Substitui ou aumenta Google Calendar, Calendly",
      description:
        "Reúne seus Google Calendars para que um agente encontre horários, agende ou reagende eventos e gerencie reservas.",
    },
    dispatch: {
      replaces: "Controle de missão para seus aplicativos nativos de agente",
      description:
        "Mensagens e gerenciamento centralizados para todos os agentes da sua pilha. Fale com seus agentes de Slack, Telegram ou da web; rotear trabalhos, reter memória, aprovar ações e delegar entre aplicativos em A2A.",
    },
    chat: {
      replaces: "Um aplicativo mínimo estilo ChatGPT para seu próprio agente",
      description:
        "Chat-primeiro andaime de aplicativo com threads duráveis, uma barra lateral padrão, ações, autenticação, sincronização ao vivo e um caminho limpo para adicionar telas ou conectar seu próprio back-end de agente.",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "Perguntas frequentes",
      title: "Respostas para perguntas frequentes",
    },
    analytics: {
      faq: {
        question1: "O que é o Agent-Native Analytics?",
        answer1:
          "Agent-Native Analytics é uma ferramenta de análise de IA gratuita e de código aberto. Faça perguntas a um agente de IA sobre dados conectados, inspecione consultas e crie painéis reutilizáveis. Também inclui repetição de sessão, rastreamento de erros e monitoramento de uptime.",
        question2: "Preciso saber SQL para usar o Analytics?",
        answer2:
          "Você pode fazer perguntas em linguagem natural e deixar seu agente de IA escrever as consultas. Para o BigQuery, também é possível criar gráficos selecionando tabelas, métricas e filtros no Explorer. O SQL continua disponível para inspeção, e alguém familiarizado com seus dados pode precisar ajudar a conectar fontes e definir métricas.",
        question3: "Quais fontes de dados posso conectar?",
        answer3:
          "As fontes compatíveis incluem BigQuery, Google Analytics 4, Amplitude, Mixpanel, PostHog, HubSpot e Stripe. Cada fonte precisa das credenciais adequadas ou de uma conexão de workspace compartilhada concedida ao Analytics. As respostas disponíveis dependem dos dados e permissões que você conectar.",
        question4: "Posso usar nossas próprias definições de métricas?",
        answer4:
          "Sim. Use o dicionário de dados para documentar definições, nomes de tabelas e colunas, exemplos de consultas e exceções, como excluir contas internas. Seu agente de IA pode usar essas definições ao escrever consultas. Revise o SQL e os resultados ao conferir uma métrica de negócio.",
        question5: "Posso compartilhar painéis e agendar relatórios?",
        answer5:
          "Sim. Compartilhe painéis com colegas de equipe ou sua organização com acesso de visualizador, editor ou administrador. Você também pode agendar relatórios por e-mail com os resultados atuais do painel, ou configurar alertas para as condições que quiser acompanhar.",
      },
      heroEyebrow: "Analytics",
      heroTitle:
        "Faça uma pergunta. Obtenha o gráfico, a consulta e o contexto.",
      heroDescription:
        "Reúna dados de armazém, produtos e receitas. O agente verifica suas definições de métricas, escreve o SQL e transforma a resposta em um painel reutilizável.",
      heroCta: "Explore seus dados",
      useCasesHeading: "Siga o sinal da métrica para a sessão",
      useCasesBody:
        "Mantenha o raciocínio ao lado de cada resultado e, em seguida, leve um gráfico para um painel ou investigação de sessão.",
      useCase1Title: "Explique uma mudança na ativação",
      useCase1Body:
        "Compare coortes e canais em uma conversa. O agente usa suas definições de métricas documentadas, escreve a consulta e mostra as evidências por trás da mudança.",
      useCase2Title: "Crie uma avaliação de receita vital",
      useCase2Body:
        "Peça ao agente para combinar métricas de faturamento, CRM ou armazém em um painel. Filtros e painéis persistem para sua próxima revisão.",
      useCase3Title: "Rastreie uma métrica para uma sessão real",
      useCase3Body:
        "Passe de um pico ou erro para a sessão por trás dele. Inspecione a atividade do console e da rede e compartilhe o contexto de diagnóstico temporário com o agente.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para consultar, visualizar e explorar",
      feature1Title: "Pergunte através de dados conectados",
      feature1Body:
        "Faça perguntas sobre depósitos, produtos e fontes de receita. O agente transforma a resposta em um gráfico e dá suporte ao detalhamento do acompanhamento.",
      feature2Title: "Painéis que o agente pode editar",
      feature2Body:
        "Peça ao agente para adicionar ou remodelar painéis, filtros e detalhamentos. As alterações ficam em um painel reutilizável que sua equipe pode compartilhar.",
      feature3Title: "SQL visível e contexto métrico",
      feature3Body:
        "Inspecione a consulta por trás de um resultado e a definição de métrica usada para escrevê-lo. Refine o SQL quando precisar de mais controle.",
      feature4Title: "Um espaço de trabalho para fontes de dados",
      feature4Body:
        "Conecte BigQuery, GA4, análise de produtos, HubSpot e Stripe e explore os dados permitidos no mesmo aplicativo.",
      feature5Title: "Definições que o agente segue",
      feature5Body:
        "Documente regras métricas, junções, exemplos e dicas conhecidas. O Analytics fornece esse contexto ao agente quando ele escreve consultas.",
      feature6Title: "Repetição da sessão com diagnóstico",
      feature6Body:
        "Passe de um erro para uma gravação com eventos de console e de rede à vista. Compartilhe um link de diagnóstico temporário para investigação assistida por agente.",
      finalCtaHeading: "Comece com uma pergunta sobre seus dados",
      finalCtaBody:
        "Conecte uma fonte e peça ao seu agente de IA o primeiro gráfico.",
      finalCtaButton: "Explore seus dados",
      s001: "Captura de tela do modelo Analytics",
      s002: "Conectores de dados",
      s003: "Tipos de gráfico",
      s004: "Explorador de consultas",
      s005: "Linguagem natural",
      s006: "Todos os modelos",
      s007Primary: "A alternativa de código aberto para",
      s007Secondary: "Amplitude e FullStory",
      s008: "Conecte qualquer fonte de dados, solicite qualquer gráfico, crie painéis reutilizáveis ​​— o agente AI escreve o SQL.",
      s009: "Experimentar",
      s010: "O que você pode fazer",
      s011: "Tudo que você precisa para substituir sua pilha de análises.",
      s012: "Consultas em linguagem natural",
      s013: "Pergunte em inglês simples. O agente escreve o SQL e constrói o gráfico.",
      s014: "Painéis reutilizáveis",
      s015: "Painéis persistentes com controles de data, subvisualizações e painéis redimensionáveis.",
      s016: "Acesso direto BigQuery com histórico, contagens de linhas e URLs compartilháveis.",
      s017: "Autoaperfeiçoamento",
      s018: "O agente modifica o próprio aplicativo. Precisa de um novo tipo de gráfico? Basta perguntar.",
      s019: "Conecte tudo",
      s020: "Vários conectores integrados para serviços populares. O agente escreve novos sob demanda.",
      s021: "CRM e receita",
      s022: "Engenharia",
      s023: "GitHub, Jira, Sentry — PRs, tickets, sprints e rastreamento de erros.",
      s024: "Infraestrutura",
      s025: "Comunicação",
      s026: "Content e SEO",
      s027: "Comunidade",
      s028: "Dicionário de dados vivos",
      s029: "Definições de métricas com modelos de consulta, padrões de junção, dicas conhecidas e frequência de atualização. Sincronizado de Notion com validação orientada pela comunidade.",
      s030: "Modelos de consulta e resultados de exemplo para cada métrica",
      s031: "Pontuação e validação de confiança com aprovações de revisores",
      s032: "Sugestões e descobertas de métricas baseadas em AI",
      s033: "Atraso de dados, dependências e intervalos de datas válidos documentados",
      s034: "Usuários ativos semanais",
      s035: "Diariamente",
      s036: "~2 horas",
      s037: "Exclui e-mails internos da @empresa",
      s038: "Validado ✓",
      s039: "Como se compara",
      s040: "Painel UI",
      s041: "Sim, rígido",
      s042: "No",
      s043: "Sim, totalmente personalizável",
      s044: "Limitado",
      s045: "Sim, efêmero",
      s046: "Sim, gráficos persistentes",
      s047: "SDKs integrado",
      s048: "Carregamento manual",
      s049: "Várias fontes + personalizado",
      s050: "Dicionário de dados",
      s051: "Básico",
      s052: "Métricas completas com contexto",
      s053: "Personalização",
      s054: "Somente configuração",
      s055: "Somente aviso",
      s056: "Código fonte completo",
      s057: "Preços",
      s058: "Por assento, por evento",
      s059: "Assinatura",
      s060: "Gratuito e de código aberto",
      s061: "Comece em minutos",
      s062: "Comece com o modelo, conecte seus dados e comece a construir painéis.",
      s063: "Leia os documentos",
      s064: "Ver todos os modelos",
    },
    calendar: {
      faq: {
        question1: "O que é o Agent-Native Calendar?",
        answer1:
          "O modelo Agent-Native Calendar é gratuito e de código aberto. Ele é um assistente de agendamento com IA que se conecta ao Google Calendar. Use um agente de IA para gerenciar eventos e encontrar horários, ou compartilhe links de reserva para que outras pessoas agendem com você.",
        question2: "Quais calendários posso conectar?",
        answer2:
          "Conecte várias contas do Google para ver os eventos delas juntos. Eventos novos e atualizados são gravados no calendário principal da conta selecionada. Você também pode exibir feeds ICS ou webcal somente leitura; eles não são integrações bidirecionais com Outlook ou Apple Calendar. Calendários do Google compartilhados são somente visualização.",
        question3: "O que o agente de IA pode fazer com meu calendário?",
        answer3:
          "Seu agente de IA pode verificar sua agenda, encontrar horários disponíveis e criar ou reagendar eventos. Quando você pede para ele encontrar um horário, ele verifica suas regras de disponibilidade e eventos existentes, além das informações de livre/ocupado dos convidados nomeados quando acessíveis. Você escolhe o horário sugerido antes que a reunião seja marcada.",
        question4:
          "As pessoas precisam de uma conta para marcar uma reunião comigo?",
        answer4:
          "Não. Qualquer pessoa com seu link de reserva público pode escolher um horário disponível e responder suas perguntas de reserva sem fazer login. Após a reserva, ela recebe um link privado para reagendar ou cancelar a reunião.",
        question5:
          "Um link de reserva pode verificar a disponibilidade de vários anfitriões?",
        answer5:
          "Sim. Adicione coanfitriões obrigatórios, e o Calendar verifica as informações de livre/ocupado deles antes de oferecer um horário. Para também respeitar o horário de trabalho configurado de cada coanfitrião, você e esse coanfitrião precisam adicionar os calendários um do outro como sobreposições. Sem esse compartilhamento mútuo, o Calendar verifica apenas as informações de livre/ocupado deles.",
      },
      s001: "Captura de tela do modelo Calendar",
      heroEyebrow: "Calendar",
      heroTitle:
        "Encontre tempo, marque reuniões e adapte seu dia com um agente",
      heroDescription:
        "O Agenda reúne suas agendas do Google e regras de disponibilidade para que o agente possa encontrar vagas compartilhadas, preparar reservas e ajudar a atualizar eventos.",
      heroCta: "Comece a agendar",
      useCasesHeading: "Deixe o agente cuidar dos detalhes do agendamento",
      useCasesBody:
        "Verifique a disponibilidade real nos calendários e revise uma proposta clara antes de uma reunião ser criada ou movida.",
      useCase1Title: "Transforme um link de reserva em uma reunião preparada",
      useCase1Body:
        "Ofereça apenas horários que respeitem horário de trabalho, aviso prévio e buffers. Colete os detalhes necessários e adicione o link do vídeo quando o convidado fizer a reserva.",
      useCase2Title: "Encontre um slot que todos possam fazer",
      useCase2Body:
        "Peça ao agente para comparar o horário livre/ocupado dos participantes e as sobreposições de calendário. Ele retorna a abertura compartilhada e os calendários verificados.",
      useCase3Title: "Reagende sem perder o fio da conversa",
      useCase3Body:
        "Solicite um horário posterior e deixe o agente verificar os convidados, preservar os detalhes da reunião e preparar o convite atualizado para sua análise.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo o que você precisa para agendar, marcar e reagendar",
      feature1Title: "Agendamento em linguagem natural",
      feature1Body:
        "Peça ao agente para verificar a disponibilidade, propor um horário e criar ou movimentar um evento com seus convidados e detalhes da reunião.",
      feature2Title: "Disponibilidade entre contas",
      feature2Body:
        "Visualize agendas do Google conectadas em conjunto e inclua feeds somente leitura como contexto de programação.",
      feature3Title: "Reservando páginas com entrada",
      feature3Body:
        "Crie links para diferentes tipos de reunião, defina a duração e as perguntas de reserva e deixe os convidados escolherem um horário disponível.",
      feature4Title: "Regras que moldam cada slot",
      feature4Body:
        "Defina horários de trabalho, buffers, aviso, fuso horário e horizonte de reserva para que os horários sugeridos e públicos se ajustem à sua programação.",
      feature5Title: "Verificações reais de vários hosts",
      feature5Body:
        "Adicione os coanfitriões necessários e verifique a disponibilidade de livre/ocupado antes de oferecer um horário. O Calendário também respeita sobreposições de horário de trabalho compartilhado quando configurado.",
      feature6Title: "Acompanhamento de reuniões gerenciadas por agentes",
      feature6Body:
        "Mantenha os detalhes do Google Meet ou Zoom anexados enquanto o agente prepara alterações no evento e atualiza convites.",
      finalCtaHeading: "Coloque sua próxima reunião no calendário",
      finalCtaBody:
        "Encontre um horário com seu agente de IA ou envie um link de reserva.",
      finalCtaButton: "Comece a agendar",
      s002: "Calendar visualizações",
      s003: "Ações do agente",
      s004: "Tipos de link de reserva",
      s005: "Todos os modelos",
      s006Primary: "A alternativa de código aberto",
      s006Secondary: "Google Calendar e Calendly",
      s007: "Sincronização Google Calendar de várias contas, disponibilidade configurável e links de reserva personalizáveis no estilo Calendly — com um agente AI que agenda em seu nome.",
      s008: "Experimentar",
      s009: "O login usa apenas a identidade Google básica, mas a conexão com a sincronização Calendar solicita acesso ao calendário. Alguns administradores do Workspace podem exigir aprovação para a demonstração hospedada. Execute localmente para usar seu próprio cliente Google OAuth.",
      s010: "O que você pode fazer",
      s011: "Tudo o que você precisa para substituir seu calendário e sua pilha de agendamento.",
      s012: "Várias visualizações Calendar",
      s013: "Visualizações mensais, semanais e diárias com gerenciamento de eventos de arrastar e soltar.",
      s014: "Agendamento de linguagem natural",
      s015: "Diga ao agente para encontrar um horário, criar um evento ou reprogramar – ele cuida do resto.",
      s016: "Links de reserva personalizáveis",
      s017: "Crie várias páginas de reserva no estilo Calendly com diferentes durações e disponibilidades. Os visitantes escolhem um slot que funcione.",
      s018: "Autoaperfeiçoamento",
      s019: "O agente modifica o próprio aplicativo. Precisa de uma nova visualização ou fluxo de reserva? Basta perguntar.",
      s020: "Conecte várias contas Google via OAuth 2.0. Extraia eventos de todos os seus calendários e crie eventos que sejam sincronizados com Google.",
      s021: "OAuth 2.0 multiconta com atualização automática de token",
      s022: "Sincronização baseada em pull – sem necessidade de webhooks",
      s023: "Criar, atualizar e excluir eventos em Google",
      s024: "Crie links de reserva personalizáveis onde qualquer pessoa pode reservar um horário com você. Configurações de disponibilidade configuráveis ​​por tipo de reserva.",
      s025: "Seletor de data + seleção de intervalo de tempo",
      s026: "Respeita a sua disponibilidade e eventos existentes",
      s027: "Captura de informações do visitante + confirmação",
      s028: "Agendamento baseado em agente",
      s029: "O agente executa scripts para sincronizar calendários, criar eventos, verificar disponibilidade e gerenciar reservas. Tudo através da linguagem natural.",
      s030: '"Sincronize meu Google Calendar para este mês"',
      s031: '"Encontre um horário de 30 minutos na próxima terça-feira para uma reunião de equipe"',
      s032: '"Crie um stand-up recorrente às 9h todos os dias da semana"',
      s033: '"Mostre-me minha disponibilidade para a próxima semana"',
      s034: "Como se compara",
      s035: "Interface de calendário",
      s036: "Cheio, rígido",
      s037: "Mínimo",
      s038: "Completo, totalmente personalizável",
      s039: "AI agendamento",
      s040: "Linguagem natural, controle total",
      s041: "Página de reserva",
      s042: "Horários disponíveis",
      s043: "Sim, marca limitada",
      s044: "Domínio próprio totalmente personalizável",
      s045: "Personalização",
      s046: "Apenas configurações",
      s047: "Somente marca",
      s048: "Código fonte completo",
      s049: "Preços",
      s050: "Gratuito / Espaço de trabalho",
      s051: "$10+ / mês por usuário",
      s052: "Gratuito e de código aberto",
      s053: "Comece em minutos",
      s054: "Comece com o modelo, conecte Google Calendar e comece a agendar com AI.",
      s055: "Leia os documentos",
      s056: "Ver todos os modelos",
      s057: "Nota da demonstração hospedada",
      s058: "Sincronização bidirecional",
    },
    assets: {
      faq: {
        question1: "O que é o Agent-Native Assets?",
        answer1:
          "Agent-Native Assets é uma biblioteca de assets de marca gratuita e de código aberto com geração de imagem e vídeo por IA. Organize mídias existentes, forneça referências de marca e trabalhe com um agente de IA para gerar, editar e reutilizar assets em vários projetos.",
        question2: "Como o Assets usa minhas diretrizes de marca?",
        answer2:
          "Adicione seu logotipo, imagens de referência, cores e notas de estilo a um kit de marca. Modelos reutilizáveis fornecem instruções para tipos específicos de conteúdo. Seu agente de IA usa esse contexto para guiar a geração, e você pode revisar e refinar os resultados antes de salvá-los.",
        question3: "Posso enviar e organizar imagens e vídeos existentes?",
        answer3:
          "Sim. Envie mídias existentes ou importe um asset a partir de uma URL, depois organize-o em bibliotecas e pastas junto com o conteúdo gerado. Você pode navegar e pesquisar na biblioteca, reutilizar assets como referências ou exportá-los para outro projeto.",
        question4: "Meu agente de IA pode usar o Assets a partir de outro app?",
        answer4:
          "Sim. Conecte um agente compatível pela integração MCP do Assets para pesquisar, gerar e selecionar mídias pelo chat. Apps Agent-Native também podem solicitar assets ou incorporar um seletor. A experiência disponível depende do app hospedeiro e da sua conexão com o Assets.",
        question5: "O Assets pode usar meu logotipo real nas imagens geradas?",
        answer5:
          "Sim. Defina um logotipo canônico no seu kit de marca e ative o compositing de logotipo para a geração. O Assets posiciona o logotipo original sobre a imagem depois da geração, para que o modelo de imagem não o redesenhe. Revise o posicionamento e a imagem ao redor antes de usar.",
      },
      s001: "Captura de tela do app Assets",
      imageCredits: "Créditos das imagens",
      heroEyebrow: "Assets",
      heroTitle: "Gere imagens da marca em uma conversa",
      heroDescription:
        "Descreva o que você precisa, forneça ao seu agente um kit de marca ou referência e compare as variações geradas durante a conversa.",
      heroCta: "Gere uma imagem",
      useCasesHeading: "O que você pode fazer com o Assets?",
      useCasesBody:
        "Crie imagens de campanha, adapte visuais para novos projetos, ou dê à sua equipe e aos agentes de IA uma biblioteca de marca compartilhada.",
      useCase1Title: "Criar visuais de campanha",
      useCase1Body:
        "Peça ao seu agente de IA imagens para blog, artes para redes sociais ou visuais de lançamento usando suas referências de marca. Compare as opções e refine a que você escolher.",
      useCase2Title: "Adaptar imagens para novos projetos",
      useCase2Body:
        "Dê ao seu agente de IA uma imagem existente e descreva as mudanças que você precisa, como um fundo diferente ou espaço para um título.",
      useCase3Title: "Compartilhar assets de marca em todo o seu trabalho",
      useCase3Body:
        "Mantenha logotipos, imagens de produto e referências de marca juntos para que colegas de equipe e agentes de IA conectados encontrem mídias para apresentações, sites e outros projetos.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo o que você precisa para gerar, refinar e reutilizar",
      feature1Title: "Bibliotecas de assets de marca",
      feature1Body:
        "Organize mídias enviadas e geradas em bibliotecas e pastas. Adicione logotipos, imagens de referência e notas de estilo para seu agente de IA usar.",
      feature2Title: "Geração de imagem e vídeo por IA",
      feature2Body:
        "Descreva a mídia que você precisa e escolha suas referências de marca. Gere opções de imagem ou vídeos curtos, depois revise os resultados antes de salvar.",
      feature3Title: "Edição de imagem",
      feature3Body:
        "Peça ao seu agente de IA para editar ou reestilizar uma imagem. Use o asset existente como referência e refine-o com feedback.",
      feature4Title: "Modelos reutilizáveis",
      feature4Body:
        "Salve instruções de geração para trabalhos recorrentes, como capas de blog ou artes para redes sociais. Associe modelos a um kit de marca para reutilizar suas referências.",
      feature5Title: "Posicionamento do logotipo original",
      feature5Body:
        "Defina o logotipo do seu kit de marca e adicione-o às imagens geradas. O compositing de logotipo posiciona o arquivo original em vez de gerar uma nova versão.",
      feature6Title: "Acesso do agente",
      feature6Body:
        "Conecte seu agente de IA para pesquisar na biblioteca, gerar mídias e escolher assets pelo chat. Apps compatíveis também podem incorporar um seletor de assets.",
      finalCtaHeading: "Crie seu próximo asset de marca",
      finalCtaBody:
        "Escolha suas referências e diga ao seu agente de IA o que você precisa.",
      finalCtaButton: "Gere uma imagem",
    },
    chat: {
      faq: {
        question1: "O que é o Agent-Native Chat?",
        answer1:
          "O Agent-Native Chat é um app de chat com IA gratuito e de código aberto para desenvolvedores. Inclui threads salvas, uma interface de chat com agente, autenticação, actions compartilhadas e sincronização em tempo real. Você adiciona os dados e o comportamento específicos do seu domínio para sua aplicação.",
        question2: "O Chat é um assistente de IA pronto?",
        answer2:
          "O Chat oferece uma interface de conversa funcional e o framework por trás dela. Ele inclui uma action de exemplo, mas os fluxos de trabalho de negócio e as integrações com provedores ficam por sua conta implementar e configurar.",
        question3: "Posso adicionar telas além da interface de chat?",
        answer3:
          "Sim. Adicione rotas e componentes para listas, filas, editores ou outras telas que seu fluxo de trabalho precisar. Conecte-as às mesmas actions e dados de aplicação que o agente usa.",
        question4: "O Chat inclui conexões com minhas ferramentas de negócio?",
        answer4:
          "O template mínimo não inclui integrações com provedores específicas de domínio. Adicione as conexões e regras de acesso que seu app precisar. Se já existe um app Agent-Native que corresponde ao seu fluxo de trabalho, o template dele pode ser um ponto de partida mais adequado.",
        question5: "Posso personalizar e implantar minha própria versão?",
        answer5:
          "Sim. Crie uma cópia com a CLI, adicione suas actions, dados e interface, e implante sua aplicação. Configure a autenticação e o acesso a provedores para seu ambiente, e teste os fluxos de trabalho que você adicionar antes de compartilhá-los com seus usuários.",
      },
      s001: "Captura de tela do app Chat",
      heroEyebrow: "Chat",
      heroTitle: "Construa seu próprio app de chat com IA",
      heroDescription:
        "Um iniciador de bate-papo gratuito e de código aberto com threads duráveis, autenticação, ações compartilhadas e um agente que você pode estender com suas próprias ferramentas e telas.",
      heroCta: "Crie seu chat",
      heroSecondaryCta: "Abrir Chat",
      useCasesHeading: "Transforme conversas em assistentes de trabalho",
      useCasesBody:
        "Adicione ações, dados e telas que permitem que seu agente responda a perguntas e avance com o trabalho.",
      useCase1Title: "Responda às perguntas com o contexto da sua equipe",
      useCase1Body:
        "Conecte as fontes que seu aplicativo precisa por meio de ações e deixe o agente reunir notas, arquivos e detalhes do projeto em uma única resposta.",
      useCase2Title: "Dê ao seu agente ferramentas para agir",
      useCase2Body:
        "Crie um protótipo de um fluxo de trabalho no chat, chame as ações que você define e refine como o agente lida com cada etapa.",
      useCase3Title: "Torne os resultados utilizáveis",
      useCase3Body:
        "Abra o trabalho do agente em uma fila, tabela ou editor para que as pessoas possam inspecionar e continuar a partir dos mesmos dados compartilhados.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading: "Um ponto de partida para seu agente e sua interface",
      feature1Title: "Conversas duradouras",
      feature1Body:
        "Crie, reabra, renomeie, fixe e arquive tópicos na barra lateral do histórico incluída.",
      feature2Title: "Chat de agente de página inteira",
      feature2Body:
        "Comece com a superfície de chat e o tempo de execução, prontos para suas próprias instruções, ferramentas e fluxos de trabalho.",
      feature3Title: "Conecte seus próprios serviços",
      feature3Body:
        "Adicione ações de provedor e fluxos de conexão para ferramentas como Granola, Linear, Drive ou Notion; o starter deixa essas integrações para seu aplicativo.",
      feature4Title: "Ações compartilhadas",
      feature4Body:
        "Mantenha as ferramentas do agente e as operações de interface na mesma superfície de ação.",
      feature5Title: "Estado do espaço de trabalho ativo",
      feature5Body:
        "Mantenha a navegação atual e o trabalho selecionado sincronizados para o usuário e o agente.",
      feature6Title: "Telas personalizadas",
      feature6Body:
        "Adicione visualizações focadas quando uma conversa precisar de uma fila, editor ou outra interface de domínio.",
      finalCtaHeading: "Construa seu primeiro fluxo de trabalho de agente",
      finalCtaBody:
        "Crie sua cópia e adicione a primeira action que seus usuários precisam.",
      finalCtaButton: "Crie seu chat",
    },
    clips: {
      s001: "Captura de tela do modelo Clips",
      heroEyebrow: "Clips",
      heroTitle: "Gravações de tela que seu agente de IA pode ver e ouvir",
      heroDescription:
        "Clips é um gravador de tela gratuito e de código aberto para compartilhar bugs, feedback e tutoriais com agentes de IA.",
      heroCta: "Gravar um clipe",
      useCasesHeading: "O que você pode fazer com o Clips?",
      useCasesBody:
        "Comece com um clipe que você gravou ou que alguém compartilhou com você. Dê ao seu agente de IA o contexto e diga o que você precisa.",
      useCase1Title: "Agir sobre feedback gravado",
      useCase1Body:
        "Dê ao seu agente de IA feedback gravado para transformar em um plano ou ajudar a implementar as mudanças solicitadas.",
      useCase2Title: "Investigar um bug relatado",
      useCase2Body:
        "Compartilhe uma gravação de bug com seu agente de IA para investigar o que deu errado e definir os próximos passos.",
      useCase3Title: "Criar a partir de um briefing gravado",
      useCase3Body:
        "Use um briefing gravado para orientar seu agente de IA na criação de uma apresentação, design, conteúdo ou mudança no app.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para gravar, transcrever e compartilhar",
      feature1Title: "Gravações legíveis por agentes",
      feature1Body:
        "Compartilhe a transcrição e as imagens com marca de tempo de um clipe com seu agente de IA por meio de um único link legível por agentes.",
      feature2Title: "Transcrições automáticas",
      feature2Body:
        "Obtenha transcrições de gravações, reuniões e ditados. Clique em qualquer linha da transcrição para voltar àquele momento.",
      feature3Title: "Logs de depuração do navegador",
      feature3Body:
        "Capture erros de console e requisições que falharam junto com sua gravação com a extensão do Clips para Chrome.",
      feature4Title: "Agente de IA integrado",
      feature4Body:
        "Pergunte ao agente de IA integrado sobre um clipe ou sobre toda a sua biblioteca, e deixe que ele edite as transcrições no chat.",
      feature5Title: "Biblioteca de gravações pesquisável",
      feature5Body:
        "Encontre clipes pesquisando suas transcrições. Organize suas gravações com pastas, tags e espaços de equipe.",
      feature6Title: "Ditado push-to-talk",
      feature6Body:
        "Mantenha Fn pressionado no app de desktop para ditar em outros aplicativos. Reveja transcrições e o texto revisado no seu histórico.",
      teammatesLine:
        "Seus colegas de equipe podem assistir à mesma gravação no player.",
      teammatesLinkLabel: "Ler o guia de compartilhamento com agentes",
      finalCtaHeading: "Ponha seu próximo clipe para trabalhar",
      finalCtaBody:
        "Grave uma explicação ou leve um clipe compartilhado para o seu agente de IA.",
      finalCtaButton: "Gravar um clipe",
      s002: "Gravação de tela",
      s003: "Logs de depuração do navegador",
      s004: "Ditar",
      s005: "Pode ver + ouvir",
      s006: "Todos os modelos",
      s007Primary: "Gravações de tela que sua",
      s007Secondary: "AI pode ver e ouvir.",
      s008: "Capture logs de depuração do navegador, obtenha transcrições e use o ditado integrado. 100% grátis, código aberto e personalizável.",
      s063: "Receba uma recomendação personalizada",
      s064: "Cole este prompt no Claude, ChatGPT ou Cursor para ver como o Clips pode impactar seu fluxo de trabalho.",
      s009: "Experimente",
      s010: "O que você pode fazer",
      s011: "Grave, transcreva e depure — um aplicativo, uma biblioteca, sem a pilha de assinaturas.",
      s012: "Gravação de tela com um clique",
      s013: "Transcrições automáticas",
      s014: "Cada gravação de tela, reunião e ditado recebe uma transcrição completa. Os agentes podem usar isso como camada de áudio e os espectadores podem clicar em qualquer linha para ir até aquele momento.",
      s015: "Ditado push-to-talk",
      s016: "Biblioteca Video pesquisável",
      s017: "Gravações de tela, transcrições de reuniões e ditados, todos indexados juntos. Pesquise em toda a sua biblioteca o que foi dito, não apenas pelo título.",
      s018: "Pesquisa de texto completo em cada transcrição",
      s019: "Pastas, tags e espaços de trabalho de equipe",
      s020: "Comentários e reações com carimbo de data/hora",
      s021: "Página do jogador com marca",
      s022: "Auto-hospedar o player. Personalize a marca, a frase de chamariz e as análises – é o seu código.",
      s023: "Domínio e tema personalizados",
      s024: "Ver contagens, taxa de exibição e desistência",
      s025: "Incorporável em qualquer site",
      s026: "Fluxos de trabalho de vídeo com tecnologia de agente",
      s027: "Pergunte ao agente qualquer coisa sobre sua biblioteca ou cole um link Clips compartilhado em outro agente — ele pode ler transcrições, inspecionar quadros com carimbo de data/hora, ler os erros capturados do console e solicitações com falha por trás de um bug e redigir acompanhamentos escritos de suas gravações.",
      s028: '"Puxe itens de ação do stand-up de hoje"',
      s029: '"Encontre o ditado onde descrevi o plano de lançamento"',
      s030: '"Elabore um e-mail de acompanhamento desta reunião"',
      s031: '"Leia os erros do console neste clipe de bug e proponha uma correção"',
      s032: "Como se compara",
      s033: "Gravação de tela",
      s034: "Sim",
      s035: "No",
      s036: "Captura de depuração do navegador (console + rede)",
      s037: "Notas de reunião sincronizadas com Calendar",
      s038: "Ditado push-to-talk",
      s039: "AI resumos e itens de ação",
      s040: "Limitado",
      s041: "Agente completo: capítulos, ações, Q&A",
      s042: "Agente edita transcrições e código",
      s043: "Links de mídia do agente coláveis",
      s044: "Apenas transcrição",
      s045: "Pacote de registro + captura de tela",
      s046: "Apenas notas",
      s047: "Somente texto",
      s048: "Transcrição + quadros com carimbo de data/hora",
      s049: "Propriedade de dados",
      s050: "Armazenamento do fornecedor",
      s051: "Nuvem do fornecedor",
      s052: "Você é dono dos seus dados e até do próprio código do aplicativo.",
      s053: "Preços",
      s054: "$15-30 / mês por usuário",
      s055: "Camadas gratuitas + pagas",
      s056: "$18-25 / mês por usuário",
      s057: "$12-15 / mês por usuário",
      s058: "Gratuito e de código aberto",
      s059: "Comece agora",
      s060: "Escolha o que capturar e comece a gravar no Clips.",
      s062: "Ver todos os modelos",
      faq: {
        question1: "O que é o Agent-Native Clips?",
        answer1:
          "Agent-Native Clips é um gravador de tela gratuito e de código aberto para compartilhar bugs, feedback e tutoriais com agentes de IA. Ele fornece ao seu agente de IA uma transcrição e imagens com marca de tempo de uma gravação, enquanto as pessoas podem assistir ao mesmo clipe.",
        question2:
          "Posso compartilhar gravações com Claude, ChatGPT ou Cursor?",
        answer2:
          "O Clips fornece um link legível por agentes com uma transcrição e imagens com marca de tempo. Seu agente precisa conseguir abrir o conteúdo do link e ler imagens para usar os dois. Alguns modos de chat conseguem ler a transcrição, mas exigem que você envie uma imagem separadamente.",
        question3: "Preciso da extensão do Chrome para gravar minha tela?",
        answer3:
          "Não. Você pode gravar no app web do Clips. Use a extensão do Chrome quando também quiser mensagens de console e diagnósticos de rede da aba que está demonstrando.",
        question4:
          "Agentes de IA conseguem assistir às minhas gravações de tela?",
        answer4:
          "Com o Clips, agentes de IA compatíveis conseguem entender sua gravação por meio de uma transcrição e imagens com marca de tempo. Eles usam o texto e as imagens em vez de reproduzir o vídeo, então você pode fazer perguntas sobre o que aconteceu ou dar ao seu agente de IA uma tarefa baseada na gravação.",
        question5: "Quem pode acessar uma gravação compartilhada?",
        answer5:
          "As gravações usam links públicos por padrão, a menos que sua organização altere essa configuração. Qualquer pessoa com o link pode acessá-las. Há opções de acesso privado e organizacional disponíveis, e clipes privados podem ser compartilhados com agentes por meio de links temporários sem tornar a gravação pública.",
      },
      quickStart: {
        recordingMode: "Modo de gravação",
        modeScreenCamera: "Tela + câmera",
        modeScreenOnly: "Somente tela",
        modeCameraOnly: "Somente câmera",
        captureSource: "Fonte de captura",
        surfaceWindow: "Janela",
        surfaceBrowser: "Aba do navegador",
        surfaceScreen: "Tela",
        audioSource: "Fonte de áudio",
        defaultMicrophone: "Microfone padrão",
        startRecording: "Iniciar gravação",
        uploadVideo: "Enviar vídeo",
        importLoom: "Importar do Loom",
      },
    },
    content: {
      faq: {
        question1: "O que é o Agent-Native Content?",
        answer1:
          "Agent-Native Content é um espaço de trabalho gratuito e de código aberto para documentos, tarefas e bancos de dados. Ele combina um editor de documentos com IA e tabelas estruturadas e páginas compartilhadas que pessoas e agentes de IA conectados podem ler e atualizar juntos.",
        question2: "Posso usar meu próprio agente de IA com o Content?",
        answer2:
          "Sim. O Content oferece uma conexão MCP para ferramentas compatíveis, como Claude Code, Codex e Cursor. Depois de conectar e autorizar o acesso, seu agente pode trabalhar com os documentos e bancos de dados disponíveis para ele. Você também pode usar o agente integrado do Content.",
        question3: "Posso pedir para a IA revisar meu texto sem reescrevê-lo?",
        answer3:
          "Sim. Peça ao seu agente de IA para deixar comentários em um documento ou trecho. Você pode ler o feedback e fazer as alterações você mesmo, ou pedir ao agente para editar o texto. Pedir comentários não exige entregar a redação a ele.",
        question4:
          "O Content consegue acompanhar tarefas e coletar pedidos da equipe?",
        answer4:
          "Sim. Crie um banco de dados com campos como responsável, status, data de entrega e próximo passo. Adicione descrições explicando o que cada campo deve conter. Essas descrições orientam seu agente de IA ao criar ou atualizar itens, inclusive para pedir informações que estejam faltando.",
        question5:
          "Posso controlar quem edita meu trabalho e restaurar uma versão anterior?",
        answer5:
          "Sim. Novos documentos são privados por padrão. Compartilhe-os com acesso de visualização, edição ou administração, e use o histórico de versões da página para restaurar um snapshot anterior. Restaurar um snapshot substitui o conteúdo atual da página.",
      },
      s001: "Captura de tela do modelo Content",
      heroEyebrow: "Content",
      heroTitle: "Crie e organize seu trabalho com seu agente de IA",
      heroDescription:
        "Content é um espaço de trabalho gratuito e de código aberto para documentos, listas de tarefas e bancos de dados que você e seus agentes de IA podem ler e atualizar juntos.",
      heroCta: "Organize seu trabalho",
      useCasesHeading: "O que você pode fazer com o Content?",
      useCasesBody:
        "Trabalhe em um rascunho, acompanhe o que ainda precisa ser feito ou reúna os detalhes de um novo pedido.",
      useCase1Title: "Escreva e revise conteúdo",
      useCase1Body:
        "Peça ao seu agente de IA para redigir uma página, revisar um trecho ou deixar comentários no seu texto. Escolha como você quer que ele ajude.",
      useCase2Title: "Acompanhe o trabalho com seus agentes",
      useCase2Body:
        "Mantenha tarefas, status e próximos passos em uma tabela compartilhada. Peça aos seus agentes de IA conectados para atualizá-la enquanto você avança em um projeto.",
      useCase3Title: "Colete pedidos de projeto",
      useCase3Body:
        "Configure uma tabela para pedidos de design ou outro trabalho da equipe. Dê instruções em cada campo para que seu agente de IA possa pedir os detalhes que faltarem.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo o que você precisa para escrever, organizar e colaborar",
      feature1Title: "Escrita e revisão com IA",
      feature1Body:
        "Obtenha um primeiro rascunho, peça alterações no texto selecionado ou peça comentários. Seu agente de IA trabalha diretamente no documento.",
      feature2Title: "Documentos e páginas aninhadas",
      feature2Body:
        "Escreva páginas com títulos, tabelas, imagens e blocos de código. Agrupe documentos relacionados em um projeto e pesquise por título e conteúdo para encontrá-los.",
      feature3Title: "Bancos de dados e visualizações",
      feature3Body:
        "Organize o trabalho em tabelas, quadros ou calendários. Adicione campos para responsáveis, datas e status, com um documento completo por trás de cada linha.",
      feature4Title: "Instruções de página e campo",
      feature4Body:
        "Descreva o que deve constar em uma página ou em um campo do banco de dados. Dê aos seus agentes de IA orientações sobre as informações e o formato que você espera.",
      feature5Title: "Agentes de IA conectados",
      feature5Body:
        "Conecte agentes de ferramentas como Claude Code, Codex ou Cursor para ler e atualizar seus documentos e bancos de dados junto com o agente integrado.",
      feature6Title: "Colaboração em equipe",
      feature6Body:
        "Edite páginas em conjunto, comente trechos e responda em threads. Compartilhe com pessoas específicas ou com sua organização e escolha o nível de acesso delas.",
      finalCtaHeading: "Traga seu próximo projeto para o Content",
      finalCtaBody:
        "Comece com um documento, uma lista de tarefas ou uma tabela que sua equipe já usa.",
      finalCtaButton: "Organize seu trabalho",
      s002: "Todos os modelos",
      s003: "Código aberto Obsidian para MDX",
      s004: "Edite arquivos Markdown/MDX locais como Obsidian, gere blocos personalizados interativos avançados e escreva com um agente AI que conhece seus documentos.",
      s005: "Experimentar",
      s006: "Escreva",
      s007: "Editor rico para Markdown/MDX local com formatação, títulos, blocos de código e mídia.",
      s008: "Refinar com AI",
      s009: "Reescreva, expanda, resuma ou altere o tom de qualquer seleção.",
      s010: "Construir blocos MDX",
      s011: "Gere componentes interativos e mantenha-os editáveis em seus documentos.",
      s012: "Tudo que você precisa",
      s013: "Um espaço de trabalho de conteúdo completo - como Obsidian para MDX, com colaboração no estilo Notion quando você precisar.",
      s014: "Projetos e Documentos",
      s015: "Organize em projetos com documentos aninhados. Navegação e pesquisa na árvore da barra lateral.",
      s016: "Consciente da marca AI",
      s017: "O agente aprende sua voz, guia de estilo e tom. Cada rascunho soa como você.",
      s018: "Sincronização Notion bidirecional. Importe páginas de Notion, edite localmente e empurre as alterações de volta.",
      s019: "Arquivos locais Markdown/MDX",
      s020: "Edite documentos de repositório diretamente como Obsidian, visualize as alterações e sincronize-as novamente quando usar o modo hospedado.",
      s021: "Blocos MDX personalizados",
      s022: "Gere componentes locais interativos, insira-os em MDX e edite suas propriedades no documento UI.",
      s023: "Automação de scripts",
      s024: "Geração de conteúdo em lote, referência cruzada e pipelines de publicação.",
      s025: "Autoaperfeiçoamento",
      s026: "O agente modifica o próprio aplicativo. Precisa de um novo fluxo de trabalho? Basta perguntar.",
      s027: "Escreva aqui, publique em qualquer lugar",
      s028: "Conecte-se a qualquer CMS headless por meio de scripts. O agente cuida de todo o fluxo de trabalho.",
      s029: "Agente executa scripts de publicação de forma autônoma",
      s030: "Markdown, HTML ou qualquer formato de sua preferência",
      s031: "Sincronização Markdown/MDX local opcional para fluxos de trabalho que priorizam o arquivo",
      s032: "Rascunho de conteúdo no editor",
      s033: '"Publicar isto em WordPress"',
      s034: "Agente executa script de publicação",
      s035: "Content ativo em seu site",
      s036: "Como se compara",
      s037: "Interface do editor",
      s038: "Cheio, rígido",
      s039: "Chat apenas",
      s040: "Completo, personalizável",
      s041: "Conscientização da marca",
      s042: "Por conversa",
      s043: "Persistente, treinado",
      s044: "Arquivos MDX locais",
      s045: "Markdown em algumas ferramentas",
      s046: "Copiar e colar manualmente",
      s047: "Edição direta de arquivos com blocos personalizados",
      s048: "Publicação CMS",
      s049: "Etapa separada",
      s050: "Fluxo de trabalho integrado",
      s051: "Personalização",
      s052: "Apenas plug-ins",
      s053: "Somente aviso",
      s054: "Código fonte completo",
      s055: "Preços",
      s056: "Por assento",
      s057: "Assinatura",
      s058: "Gratuito e de código aberto",
      s059: "Comece em minutos",
      s060: "Traga seus documentos MDX, gere blocos interativos e comece a escrever com AI.",
      s061: "Leia os documentos",
      s062: "Ver todos os modelos",
    },
    design: {
      faq: {
        question1: "O que é o Agent-Native Design?",
        answer1:
          "Agent-Native Design é uma ferramenta de design e prototipagem com IA gratuita e de código aberto. Crie protótipos HTML interativos com um agente de IA, aplique sua marca e refine designs com controles visuais ou por chat. Compartilhe o resultado para receber feedback ou exporte para desenvolvimento.",
        question2: "Posso editar um design depois que a IA o gera?",
        answer2:
          "Sim. Ajuste texto, espaçamento e estilo com controles visuais, ou peça ao agente de IA para mudar o design. Você pode comparar direções diferentes e continuar refinando a que escolher.",
        question3: "Posso usar meu próprio design system?",
        answer3:
          "Sim. Vincule um design system para guiar cores, tipografia, estilo e diretrizes de marca. Você pode reutilizá-lo em vários designs e usá-lo como contexto para as revisões do agente de IA.",
        question4: "Posso trabalhar com designs vindos do Figma?",
        answer4:
          "Sim. Design oferece suporte a fluxos de importação do Figma e uma exportação SVG dedicada, pronta para o Figma. Revise fontes, layouts e elementos editáveis depois de transferir um design, já que a compatibilidade depende da origem e do formato de exportação.",
        question5: "O que posso exportar, e é um aplicativo pronto?",
        answer5:
          "Exporte o HTML ou um ZIP dos arquivos de design, ou prepare um repasse para um agente de programação. O protótipo oferece um ponto de partida para o desenvolvimento; a lógica da aplicação, integrações, testes e implantação ainda precisam de implementação e revisão. As exportações em HTML podem usar recursos externos em tempo de execução.",
      },
      s001: "Captura de tela do modelo Design",
      heroEyebrow: "Design",
      heroTitle: "Crie protótipos interativos com seu agente de IA",
      heroDescription:
        "Design é uma ferramenta de design e prototipagem com IA gratuita e de código aberto para criar páginas e interfaces de produto com a identidade da sua marca, com designs que você mesmo pode editar.",
      heroCta: "Desenhe de graça",
      useCasesHeading: "O que você pode fazer com o Design?",
      useCasesBody:
        "Explore uma nova página, fluxo de produto ou interface antes de construí-la. Dê ao seu agente de IA o briefing e os detalhes que importam.",
      useCase1Title: "Explorar ideias de landing page",
      useCase1Body:
        "Transforme um briefing de campanha ou produto em um protótipo de landing page. Revise a mensagem, o layout e as chamadas para ação com sua equipe.",
      useCase2Title: "Trabalhar fluxos de produto",
      useCase2Body:
        "Crie o protótipo de um fluxo de onboarding, cadastro ou checkout. Percorra as etapas e refine a experiência antes de se comprometer com a implementação.",
      useCase3Title: "Criar dashboards e ferramentas internas",
      useCase3Body:
        "Transforme requisitos de fluxo de trabalho em um dashboard ou interface de administração. Explore como as pessoas vão encontrar informações e concluir suas tarefas diárias.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para criar, prototipar e compartilhar",
      feature1Title: "Protótipos interativos",
      feature1Body:
        "Descreva a página ou o fluxo de que você precisa. Seu agente de IA cria um protótipo HTML com interações que você pode testar na pré-visualização.",
      feature2Title: "Edição por IA e visual",
      feature2Body:
        "Ajuste texto, espaçamento e estilo com controles visuais, ou peça ao seu agente de IA para mudar o layout e as interações.",
      feature3Title: "Variações de design lado a lado",
      feature3Body:
        "Peça ao seu agente de IA diferentes direções de design. Compare-as na tela, escolha uma abordagem e continue refinando-a.",
      feature4Title: "Estilos de marca reutilizáveis",
      feature4Body:
        "Vincule um design system com suas cores, tipografia e estilo. Use-o para guiar novos designs e revisões em todo o seu projeto.",
      feature5Title: "Comentários de revisão de design",
      feature5Body:
        "Fixe um feedback em um elemento específico para manter o contexto claro. Envie um comentário ao seu agente de IA para trabalhar na mudança.",
      feature6Title: "Exportação HTML e repasse de código",
      feature6Body:
        "Exporte o HTML ou um ZIP dos seus arquivos de design. Dê a um desenvolvedor ou agente de programação o protótipo e o contexto para continuar a implementação.",
      finalCtaHeading: "Comece seu próximo design",
      finalCtaBody:
        "Traga um briefing. Explore as possibilidades. Refine os detalhes.",
      finalCtaButton: "Desenhe de graça",
      s002: "Descrever",
      s003: "Gerar",
      s004: "Refinar",
      s005: "Todos os modelos",
      s006: "Espaço de design de código aberto",
      s007: "Crie designs e protótipos interativos. Refine com ferramentas familiares ou faça edições de conversação. Exporte para qualquer lugar.",
      s008: "Crie algo",
      s009: "Como funciona",
      s010: "Tudo que você precisa",
      s011: "Um protótipo de estúdio com um agente que escreve e refina a fonte.",
      s012: "Protótipos HTML completos",
      s013: "Gere Alpine/Tailwind HTML independente que é renderizado no iframe de visualização e pode ser exportado diretamente.",
      s014: "Geração de variante",
      s015: "Comece em várias direções, compare-as no aplicativo e continue refinando o design mais forte.",
      s016: "Controles de ajustes",
      s017: "Ajuste visualmente variáveis de projeto comuns enquanto o agente lida com alterações estruturais e de cópia maiores.",
      s018: "Edições de conversação",
      s019: "“Deixe o título mais ousado”, “experimente uma paleta mais quente”, “adicione um botão CTA”. O agente atualiza o HTML subjacente.",
      s020: "Design Sistemas",
      s021: "Salve preferências de sistema de design reutilizáveis para que as novas gerações fiquem mais próximas da linguagem do seu produto.",
      s022: "Exporte para qualquer lugar",
      s023: "Exporte HTML, ZIP ou PDF do protótipo gerado quando estiver pronto para compartilhar ou entregar.",
      s024: "Visualização da fonte primeiro",
      s025: "A visualização é renderizada a partir do mesmo HTML que o agente edita e usa a exportação, portanto, há menos tradução entre o conceito e a transferência.",
      s026: "Pré-visualização do iframe do protótipo gerado",
      s027: "Artefatos exportáveis HTML, ZIP e PDF",
      s028: "Refinamento Conversacional",
      s029: "O agente edita a origem do protótipo. As instruções em inglês simples tornam-se alterações na cópia, layout, cores, espaçamento e interações.",
      s030: '"Faça isso parecer mais premium"',
      s031: '"Experimente uma paleta de cores mais escuras"',
      s032: '"Torne o layout do herói mais editorial"',
      s033: '"Gere três variações disso"',
      s034: "Como se compara",
      s035: "Ferramentas de maquete estática",
      s036: "Geradores de disparo único",
      s037: "Editor visual",
      s038: "Visual em primeiro lugar",
      s039: "Solicitar primeiro",
      s040: "Agente + visualização + código",
      s041: "AI geração",
      s042: "Limitado / plug-ins",
      s043: "Alerta único",
      s044: "Iterativo, conversacional",
      s045: "Saída editável",
      s046: "Arquivo nativo da ferramenta",
      s047: "Muitas vezes estático",
      s048: "Preencher HTML/CSS/JS",
      s049: "Personalização",
      s050: "Apenas plug-ins",
      s051: "Somente aviso",
      s052: "Código fonte completo",
      s053: "Preços",
      s054: "A partir de US$ 15/mês por usuário",
      s055: "Créditos por imagem",
      s056: "Gratuito e de código aberto",
      s057: "Comece em minutos",
      s058: "Comece com o modelo e comece a gerar protótipos interativos com um agente que edita a fonte.",
      s059: "Leia os documentos",
      s060: "Ver todos os modelos",
      s061: "100% grátis, código aberto e personalizável.",
    },
    dispatch: {
      faq: {
        question1: "O que é o Agent-Native Dispatch?",
        answer1:
          "O Agent-Native Dispatch é um aplicativo gratuito e de código aberto de orquestração de agentes de IA para um workspace Agent-Native. Ele coordena solicitações entre aplicativos conectados, recebe mensagens de canais compatíveis, agenda tarefas recorrentes e gerencia integrações compartilhadas.",
        question2: "Com quais aplicativos o Dispatch pode trabalhar?",
        answer2:
          "O Dispatch delega tarefas para aplicativos conectados e disponíveis no seu workspace, como Analytics ou Mail. Cada aplicativo cuida de suas próprias tarefas e dados. Configure as conexões e permissões relevantes antes de pedir ao Dispatch para usá-los.",
        question3: "Posso usar o Dispatch pelo Slack ou Telegram?",
        answer3:
          "Sim. Configure o canal de mensagens e vincule sua identidade à conta do workspace, se necessário. O Dispatch pode receber solicitações e retornar resultados por esse canal. Conectar um canal não concede automaticamente a todo remetente acesso a todos os aplicativos.",
        question4: "Os agentes podem executar tarefas em uma agenda?",
        answer4:
          "Sim. Configure uma tarefa recorrente e, se necessário, um destino de entrega para os resultados. O Dispatch mostra a última execução da tarefa, a próxima execução e o status de erro, para que você possa verificar se ela foi executada com sucesso.",
        question5: "As aprovações do Dispatch cobrem tudo o que um agente faz?",
        answer5:
          "Não. Em um workspace de equipe, o Dispatch pode exigir revisão das próprias alterações que faz em recursos e configurações compartilhados. Ações dentro de aplicativos conectados, como enviar e-mail, seguem os controles desses aplicativos. A fila de aprovações do Dispatch não é um portão universal para toda ação de agente.",
      },
      s001: "Captura de tela do modelo Dispatch",
      heroEyebrow: "Dispatch",
      heroTitle: "Coordene seus agentes de IA em um só lugar",
      heroDescription:
        "O Dispatch é um aplicativo gratuito e de código aberto de orquestração de agentes de IA para delegar trabalho a aplicativos Agent-Native conectados, agendar tarefas recorrentes e gerenciar conexões compartilhadas.",
      heroCta: "Delegue uma tarefa",
      useCasesHeading: "O que você pode fazer com o Dispatch?",
      useCasesBody:
        "Peça ajuda a um aplicativo conectado, configure uma atualização regular ou investigue uma execução de agente que precisa de atenção.",
      useCase1Title: "Delegue trabalho a partir de uma única conversa",
      useCase1Body:
        "Peça um resumo de métricas ou um rascunho de resposta. O Dispatch encaminha a solicitação ao agente Analytics ou Mail conectado e retorna o resultado.",
      useCase2Title: "Configure atualizações recorrentes para a equipe",
      useCase2Body:
        "Agende um resumo diário de métricas ou um resumo semanal a partir dos seus aplicativos conectados. Escolha um canal ou caixa de entrada configurado para onde o resultado deve chegar.",
      useCase3Title: "Investigue a atividade dos agentes",
      useCase3Body:
        "Verifique a última execução de uma tarefa e quaisquer erros. Use os detalhes de threads e monitoramento disponíveis para investigar o que aconteceu quando um fluxo de trabalho precisa de atenção.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo o que você precisa para delegar, agendar e monitorar",
      feature1Title: "Delegação entre aplicativos",
      feature1Body:
        "Envie solicitações ao aplicativo conectado que cuida do trabalho. Cada aplicativo usa seu próprio agente, ações e dados para responder.",
      feature2Title: "Conexões de mensagens",
      feature2Body:
        "Conecte canais como Slack ou Telegram para enviar solicitações e receber respostas. Vincule identidades para que o Dispatch saiba qual usuário do workspace está perguntando.",
      feature3Title: "Tarefas agendadas",
      feature3Body:
        "Defina uma agenda para o trabalho recorrente. Veja se uma tarefa está ativada, quando foi executada pela última vez, a próxima execução e qualquer erro registrado.",
      feature4Title: "Destinos de entrega salvos",
      feature4Body:
        "Salve um canal do Slack, um chat do Telegram ou um endereço de e-mail como destino de entrega. Reutilize-o para resultados agendados e verifique o status da entrega.",
      feature5Title: "Integrações compartilhadas",
      feature5Body:
        "Configure uma conexão de provedor uma vez e conceda acesso aos aplicativos que precisam dela. Gerencie conexões compartilhadas e acesso de aplicativos a partir do Dispatch.",
      feature6Title: "Aprovações de mudanças no workspace",
      feature6Body:
        "Exija que outro administrador revise as mudanças que o Dispatch faz em recursos e configurações compartilhados. Revise solicitações pendentes e aprove ou rejeite-as em um workspace de equipe.",
      finalCtaHeading: "Comece com uma tarefa conectada",
      finalCtaBody:
        "Escolha os aplicativos de que você precisa e peça ao Dispatch para coordenar o trabalho.",
      finalCtaButton: "Delegue uma tarefa",
      s002: "+ Telegram incluído",
      s003: "Interagente",
      s004: "Memória",
      s005: "Jobs recorrentes",
      s006: "Todos os modelos",
      s007: "A base do seu agente",
      s008: "Fale com seu agente de Slack, Telegram ou qualquer mensageiro e ele encaminhará para seus outros aplicativos. Trabalhos, memória, aprovações e delegação A2A — tudo em um só lugar.",
      s009: "Experimentar",
      s010: "O que você pode fazer",
      s011: "Dispatch é a porta de entrada voltada para o mensageiro para toda a pilha nativa do agente.",
      s012: "Mensagens bidirecionais com contexto de thread, respostas do Block Kit e aprovações inline. Fale de qualquer lugar.",
      s013: "As rotas Dispatch funcionam para seus outros aplicativos nativos do agente por meio do protocolo A2A. Mail, slides, design — tudo acessível em um chat.",
      s014: "Empregos recorrentes",
      s015: "Programe o agente para ser executado em um cron – reuniões diárias, resumos semanais, verificações de hora em hora. Os resultados chegam ao seu mensageiro.",
      s016: "Aprovações",
      s017: "Controle ações confidenciais por meio de aprovação com um toque em Slack. Configurar por ação: enviar e-mail, postar atualização, executar automação.",
      s018: "Memória de agente persistente",
      s019: "Dispatch lembra o contexto em conversas, tópicos e canais. Diga suas preferências uma vez - isso as leva adiante.",
      s020: "Aprendizados capturados automaticamente em cada conversa",
      s021: "Escopos de memória global, por usuário e por organização",
      s022: "Inspecione e edite o que o agente lembra",
      s023: "Roteamento entre aplicativos",
      s024: "Dispatch é o centro. Conecte seus outros aplicativos nativos do agente e cada solicitação será roteada para o agente que pode realizar o trabalho.",
      s025: '"Enviar um deck para a equipe de design" → agente Slides',
      s026: '"Responder ao último e-mail de vendas" → agente Mail',
      s027: '"Resuma os eventos deste trimestre" → agente Analytics',
      s028: "Fale com seu agente de qualquer lugar",
      s029: 'Mande uma mensagem para seu agente em Slack às 7 AM, faça o acompanhamento de Telegram no trem, obtenha uma resposta Block Kit com um botão "Abrir tópico" para entrar na conversa completa.',
      s030: '"O que está na minha agenda amanhã?"',
      s031: '"Crie um deck para Monday all-hands"',
      s032: '"Faça minha reunião matinal às 9 AM todos os dias da semana"',
      s033: '"Avise-me quando a implantação terminar"',
      s034: "Como se compara",
      s035: "Fechados AI Assistentes",
      s036: "Roteamento entre aplicativos",
      s037: "Por bot",
      s038: "Produto único",
      s039: "Definido pelo fornecedor",
      s040: "Persistente, com escopo definido, inspecionável",
      s041: "Código personalizado",
      s042: "Limitado",
      s043: "Personalização",
      s044: "Encanamento SDK",
      s045: "Fechado",
      s046: "Código fonte completo",
      s047: "Preços",
      s048: "Taxas por aplicativo",
      s049: "A partir de US$ 20/mês por usuário",
      s050: "Gratuito e de código aberto",
      s051: "Comece em minutos",
      s052: "Comece com o modelo, conecte Slack ou Telegram e coloque seu agente em todas as conversas.",
      s053: "Leia os documentos",
      s054: "Ver todos os modelos",
    },
    forms: {
      faq: {
        question1: "O que é o Agent-Native Forms?",
        answer1:
          "Agent-Native Forms é um criador de formulários com IA gratuito e de código aberto. Crie formulários e pesquisas com um agente de IA, edite os campos visualmente, publique um link público e revise ou analise as respostas no mesmo app.",
        question2: "Posso editar um formulário depois que a IA o cria?",
        answer2:
          "Sim. Altere perguntas, rótulos, opções, campos obrigatórios e a ordem dos campos no editor visual, ou peça ao seu agente de IA para fazer as alterações. As duas formas atualizam o mesmo formulário. Você também pode adicionar perguntas condicionais com base em respostas anteriores.",
        question3:
          "As pessoas precisam de uma conta para preencher meu formulário?",
        answer3:
          "Não. Qualquer pessoa com o link público de um formulário publicado pode enviar uma resposta sem conta. Formulários em rascunho não são públicos, e formulários fechados param de aceitar novas respostas.",
        question4: "Posso coletar feedback anônimo?",
        answer4:
          "Sim. Ative o modo anônimo para omitir a identidade de quem responde e os metadados de origem. Também evite perguntas que peçam nome, e-mail ou outros dados de identificação se quiser que as respostas continuem anônimas.",
        question5: "Posso enviar as respostas para o Google Sheets ou o Slack?",
        answer5:
          "Sim, depois de configurar um destino para o formulário. Slack e Discord usam URLs de webhook. O Google Sheets exige um endpoint do Google Apps Script implantado que receba os envios; apenas um link de planilha não funciona. Você também pode usar um webhook ou exportar as respostas como CSV. Exportações do agente de todas as respostas em CSV ou JSON exigem armazenamento de arquivos conectado.",
      },
      s001: "Captura de tela do modelo Forms",
      heroEyebrow: "Forms",
      heroTitle: "Crie formulários com seu agente de IA",
      heroDescription:
        "Forms é um criador de formulários com IA gratuito e de código aberto para criar pesquisas, formulários de inscrição e formulários de solicitação, com perguntas que você mesmo pode editar e respostas que seu agente de IA pode ajudar a analisar.",
      heroCta: "Criar um formulário",
      useCasesHeading: "O que você pode fazer com o Forms?",
      useCasesBody:
        "Colete feedback de clientes, inscreva pessoas em um evento ou reúna os detalhes que sua equipe precisa para atender uma solicitação.",
      useCase1Title: "Colete feedback de clientes",
      useCase1Body:
        "Pergunte aos clientes sobre a experiência deles com avaliações, perguntas de múltipla escolha e respostas escritas. Peça ao seu agente de IA para resumir o feedback recebido.",
      useCase2Title: "Reúna inscrições e cadastros",
      useCase2Body:
        "Crie um formulário para um webinar, evento ou lista de espera de produto. Colete dados de contato e preferências, depois revise ou exporte os envios.",
      useCase3Title: "Colete solicitações de projeto",
      useCase3Body:
        "Ofereça às pessoas um formulário para solicitações de design, briefings de projeto ou suporte interno. Peça prazos, requisitos e outros detalhes que sua equipe precise.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para criar, compartilhar e analisar",
      feature1Title: "Geração de formulários com IA",
      feature1Body:
        "Descreva o que você quer coletar e seu agente de IA cria o formulário. Peça para ele adicionar perguntas ou revisar campos existentes.",
      feature2Title: "Edição visual de campos",
      feature2Body:
        "Edite rótulos, opções, campos obrigatórios e a ordem das perguntas você mesmo. Escolha tipos de campo como texto, e-mail, múltipla escolha, datas, avaliações e escalas.",
      feature3Title: "Perguntas condicionais",
      feature3Body:
        "Mostre uma pergunta de acompanhamento quando uma resposta anterior corresponder a uma regra. Peça mais detalhes quando alguém selecionar “Outro”, por exemplo.",
      feature4Title: "Links públicos do formulário",
      feature4Body:
        "Publique um formulário e compartilhe o link. Defina uma mensagem de conclusão ou redirecionamento, e feche o formulário quando parar de aceitar respostas.",
      feature5Title: "Insights e exportação de respostas",
      feature5Body:
        "Revise os envios em uma tabela ou peça ao seu agente de IA resumos e tendências das respostas. Baixe a tabela de respostas como CSV.",
      feature6Title: "Integrações de envio",
      feature6Body:
        "Configure o envio para Slack, Discord, Google Sheets ou um webhook. Novas respostas vão para o destino configurado para aquele formulário.",
      finalCtaHeading: "Crie seu próximo formulário",
      finalCtaBody: "Diga ao seu agente de IA o que você quer coletar.",
      finalCtaButton: "Criar um formulário",
      s002: "Descrever",
      s003: "Gerar",
      s004: "Rota",
      s005: "Todos os modelos",
      s006Primary: "A alternativa AI de código aberto para",
      s006Secondary: "Typeform e Google Forms",
      s007: "Gere um formulário completo a partir de um prompt, refine os campos de forma conversacional e encaminhe os envios para Slack, Discord, Google Sheets ou webhooks. Seja dono dos seus dados e do seu fluxo de trabalho, sem taxas por resposta.",
      s008: "Experimentar",
      s009: "Como funciona",
      s010: "Tudo que você precisa",
      s011: "Um construtor de formulário completo com AI integrado.",
      s012: "Todos os tipos de campo",
      s013: "Texto, e-mail, número, texto longo, seleção, seleção múltipla, caixa de seleção, rádio, data, classificação e escala.",
      s014: "Edição de campo visual",
      s015: "Atualize rótulos, espaços reservados, opções, estado obrigatório e ordem dos campos no editor ou perguntando ao agente.",
      s016: "Estilo personalizado",
      s017: "Combine com sua marca – cores, fontes, layout. Ou apenas peça ao agente para “fazer com que se pareça com o nosso site de marketing”.",
      s018: "Integrações de envio",
      s019: "Envie envios estruturados para Slack, Discord, Google Sheets ou um webhook quando cada resposta chegar.",
      s020: "Páginas de compartilhamento público",
      s021: "Cada formulário obtém uma URL pública com SEO completo. Incorpore em qualquer site ou hospede em seu próprio domínio.",
      s022: "Painel de envios",
      s023: "Tabela classificável, filtros, exportação CSV e visualizações detalhadas por envio. Todos os dados residem em seu banco de dados SQL.",
      s024: "Edição Visual + Conversacional",
      s025: "Arraste campos, edite rótulos, defina validação. Ou apenas descreva a mudança e o agente atualizará o mesmo esquema de formulário.",
      s026: "Reordenação de campos com arrastar e soltar",
      s027: "Visualização ao vivo junto com o editor",
      s028: "Desfazer/refazer com histórico completo",
      s029: "Construção de formulário de conversação",
      s030: "Ignore a rotina campo por campo. Descreva o formulário uma vez e depois refine-o com uma linguagem simples.",
      s031: '"Criar um formulário de candidatura de emprego"',
      s032: '"Adicionar um menu suspenso de nível de experiência obrigatório"',
      s033: '"Tornar o campo de e-mail obrigatório"',
      s034: '"Postar cada envio para Slack"',
      s035: "Como se compara",
      s036: "AI Geradores de Formulários",
      s037: "Editor visual",
      s038: "Sim, vinculado a modelo",
      s039: "Limitado/nenhum",
      s040: "Visual + agente + código",
      s041: "AI geração",
      s042: "Nenhum/básico",
      s043: "One-shot, rígido",
      s044: "Iterativo, conversacional",
      s045: "Integrações de envio",
      s046: "Manuais",
      s047: "Limitado",
      s048: "Propriedade de dados",
      s049: "Servidores do fornecedor",
      s050: "Hospedado pelo fornecedor",
      s051: "Seu banco de dados SQL",
      s052: "Preços",
      s053: "Taxas por resposta",
      s054: "Assinatura",
      s055: "Gratuito e de código aberto",
      s056: "Comece em minutos",
      s057: "Comece com o modelo e comece a coletar envios que você possui totalmente.",
      s058: "Leia os documentos",
      s059: "Ver todos os modelos",
    },
    mail: {
      faq: {
        question1: "O que é o Agent-Native Mail?",
        answer1:
          "O modelo Agent-Native Mail é gratuito e de código aberto. Ele é um cliente de e-mail para o Gmail com um assistente de e-mail com IA. Leia e pesquise mensagens, resuma conversas, redija respostas e organize seu e-mail pela caixa de entrada ou pelo seu agente de IA.",
        question2: "O Mail funciona com minha conta do Gmail existente?",
        answer2:
          "Sim. Conecte sua conta do Gmail existente para ler e enviar e-mails pelo Mail. Você pode conectar várias contas do Gmail e pesquisar em todas elas. O Mail não oferece um novo endereço de e-mail, e atualmente é compatível com o Gmail, e não com o Outlook ou outros provedores de e-mail.",
        question3: "O agente de IA vai enviar e-mails sem minha aprovação?",
        answer3:
          "Quando você pede ao agente de IA para enviar um e-mail no chat, é necessária sua aprovação. Envios acionados por automações também exigem aprovação, a menos que você ative explicitamente o envio automático nas configurações do Mail. Você pode revisar e editar os rascunhos antes de enviá-los.",
        question4:
          "A IA pode organizar minha caixa de entrada automaticamente?",
        answer4:
          "Sim. Crie regras em linguagem natural para rotular, arquivar, marcar com estrela ou marcar como lidas as mensagens recebidas. O Mail também é compatível com filtros nativos do Gmail para condições como remetente ou assunto. Os filtros do Gmail rodam no Gmail e continuam funcionando mesmo com o Mail fechado.",
        question5:
          "Um colega de equipe pode preparar um e-mail para eu revisar?",
        answer5:
          "Sim. Um colega de equipe pode solicitar um rascunho que aparece na sua fila de revisão. Abra-o, edite a mensagem e envie quando estiver pronto. Quem solicitou não pode enviá-lo em seu nome; quem controla o envio é o dono do rascunho ou um administrador da organização.",
      },
      s001: "Captura de tela do modelo Mail",
      heroEyebrow: "Mail",
      heroTitle: "Assuma o controle da sua caixa de entrada com Jev",
      heroDescription:
        "Diga ao Jev em linguagem natural o que importa. Ele mantém visíveis os comentários humanos do GitHub, destaca as mensagens do seu gerente e tira as notificações de bots do caminho — aprendendo com suas correções.",
      heroCta: "Gerencie sua caixa de entrada",
      mobileArchiveToast:
        "1.167 notificações de bots arquivadas · 4 comentários de PR mantidos",
      useCasesHeading: "Uma caixa de entrada mais inteligente, com Jev",
      useCasesBody:
        "Crie uma regra em linguagem natural. Jev prioriza pessoas e conversas importantes, aplica os rótulos certos e arquiva mensagens repetitivas assim que chegam.",
      useCase1Title: "Mantenha as pessoas. Arquive os bots.",
      useCase1Body:
        "Diga ao Jev o que importa: mantenha no Product os comentários de pessoas em pull requests do GitHub, arquive notificações de bots e mova os e-mails da sua liderança para Important. Ajuste cada regra com um prompt e ensine o filtro de spam com seu feedback.",
      useCase2Title: "Cada e-mail com o rótulo certo",
      useCase2Body:
        "Jev classifica conversas pelo significado, não apenas por palavras-chave, para que notas de clientes, recibos e pesquisas cheguem ao lugar certo.",
      useCase3Title: "Automatize o trabalho de rotina",
      useCase3Body:
        "Defina regras para rotular ou arquivar novos e-mails em segundo plano e revise o histórico de execução sempre que desejar.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo o que você precisa para ler, escrever e organizar e-mails",
      feature1Title: "Classificação prioritária",
      feature1Body:
        "Classifique os tópicos recebidos por urgência e contexto, para que os prazos e as pessoas que aguardam uma resposta cheguem ao topo.",
      feature2Title: "Rótulos contextuais de IA",
      feature2Body:
        "Classifique as mensagens de acordo com o assunto da conversa e mantenha as mensagens semelhantes agrupadas à medida que chegam.",
      feature3Title: "Caixa de entrada controlada por agente",
      feature3Body:
        "Peça ao agente para pesquisar, resumir, rotular, arquivar, marcar com estrela ou preparar uma resposta na caixa de entrada que você está visualizando.",
      feature4Title: "Automações em segundo plano",
      feature4Body:
        "Aplique regras de linguagem simples às mensagens recebidas e inspecione as ações que o Mail tomou.",
      feature5Title: "Revise antes de enviar",
      feature5Body:
        "Peça ao agente para redigir ou revisar uma resposta e, em seguida, revise-a e edite-a antes que ela saia da sua caixa de entrada.",
      feature6Title: "Um filtro de spam que aprende",
      feature6Body:
        "Marque uma mensagem filtrada como desejada ou sinalize um e-mail indesejado. Jev aprende com cada correção e aplica isso a mensagens semelhantes.",
      finalCtaHeading: "Comece com seu próximo e-mail",
      finalCtaBody:
        "Abra uma conversa e peça ao seu agente de IA um resumo ou um rascunho de resposta.",
      finalCtaButton: "Gerencie sua caixa de entrada",
      s002: "Teclado primeiro",
      s003: "Triagem da caixa de entrada",
      s004: "Visualizações",
      s005: "Personalizável",
      s006: "Todos os modelos",
      s007Primary: "A alternativa de código aberto para",
      s007Secondary: "Superhuman e Gmail",
      s008: "Experimentar",
      s009: "A demonstração hospedada usa o aplicativo Google compartilhado de Agent-Native para acesso de Gmail, então Google pode pedir que você confirme antes de continuar. Execute localmente para usar seu próprio cliente Google OAuth.",
      s010: "O que você pode fazer",
      s011: "Tudo o que você precisa para substituir seu cliente de e-mail por uma caixa de entrada com tecnologia AI que você possui totalmente.",
      s012: "Atalhos de teclado",
      s013: "AI Triagem",
      s014: "O agente lê sua caixa de entrada, revela o que é importante, redige respostas e lida com e-mails de rotina automaticamente. Configure automações para etiquetagem e arquivamento automáticos.",
      s015: "Pesquisa inteligente",
      s016: 'Pesquisa em linguagem natural em toda a sua caixa de entrada. "E-mails da semana passada sobre o orçamento" simplesmente funciona.',
      s017: "Autoaperfeiçoamento",
      s018: "O agente modifica o próprio aplicativo. Precisa de uma pasta, filtro ou automação personalizada? Basta perguntar.",
      s019: "Gerenciamento de caixa de entrada com tecnologia AI",
      s020: "Deixe o agente fazer o trabalho pesado: triagem, rótulo, arquivamento e rascunho das respostas a partir de instruções em linguagem natural.",
      s021: "Rotulagem automática, classificação de prioridade e regras de arquivamento automático",
      s022: "Respostas elaboradas por AI para mensagens de rotina",
      s023: "Resumo do tópico e itens de ação",
      s024: "Composição com o teclado primeiro",
      s025: "Escreva e envie e-mails na velocidade do pensamento. Navegação completa pelo teclado, atalhos no estilo Notion e desenho assistido por AI.",
      s026: "Várias guias de rascunho para redigir vários e-mails de uma vez",
      s027: "AI expande rascunhos curtos em e-mails completos",
      s028: "Enviar mais tarde, suspender e lembretes de acompanhamento",
      s029: "Fluxos de trabalho de e-mail com tecnologia de agente",
      s030: "O agente lê, rascunha e organiza seu e-mail por meio de linguagem natural. Cada fluxo de trabalho é um script que você pode inspecionar e estender.",
      s031: '"Resumir meus e-mails não lidos desta semana"',
      s032: '"Elabore uma resposta para o tópico de atualização do investidor"',
      s033: '"Arquivar todos os boletins informativos com mais de 7 dias"',
      s034: '"Encontre todos os e-mails que aguardam uma resposta minha"',
      s035: "Como se compara",
      s036: "Atalhos de teclado",
      s037: "Básico",
      s038: "Excelente",
      s039: "Totalmente personalizável",
      s040: "AI assistência",
      s041: "Escrita inteligente",
      s042: "AI responde",
      s043: "Agente completo: triagem, rascunho, automatização",
      s044: "Personalização",
      s045: "Apenas configurações",
      s046: "Apenas temas",
      s047: "Código fonte completo",
      s048: "Propriedade de dados",
      s049: "Servidores de Google",
      s050: "Hospedado pelo fornecedor",
      s051: "Você possui o código",
      s052: "Preços",
      s053: "Gratuito / Espaço de trabalho",
      s054: "$30/mês por usuário",
      s055: "Gratuito e de código aberto",
      s056: "Comece em minutos",
      s057: "Comece com o modelo, conecte seu provedor de e-mail e comece a gerenciar sua caixa de entrada com AI.",
      s058: "Leia os documentos",
      s059: "Ver todos os modelos",
      s060: "Nota da demonstração hospedada",
    },
    plan: {
      faq: {
        question1: "O que é o Agent-Native Plans?",
        answer1:
          "Agent-Native Plans é uma ferramenta de planejamento visual gratuita e de código aberto para agentes de programação com IA. Revise planos de implementação com diagramas, wireframes, código anotado e comentários, ou gere recapitulações visuais de mudanças já concluídas.",
        question2: "Como uso o Plans com meu agente de programação?",
        answer2:
          "Instale as skills de planejamento e o conector com `npx @agent-native/core@latest skills add visual-plan`, depois conclua a etapa de autenticação do seu cliente. O guia de instalação cobre clientes como Claude Code e Codex. Use `/visual-plan` para pedir ao seu agente um plano de implementação visual.",
        question3:
          "Meu agente pode revisar um plano com base nos meus comentários?",
        answer3:
          "Sim. Deixe comentários no texto ou fixe-os em um elemento visual, depois peça ao seu agente para ler e responder ao feedback. Ele pode atualizar o plano e responder às discussões de revisão. Isso apoia seu processo de revisão; não impede automaticamente que o agente altere o código.",
        question4: "Posso usar o Plans para revisar código que já foi escrito?",
        answer4:
          "Sim. Use `/visual-recap` com um pull request, commit, branch ou diff para obter uma explicação visual da mudança. Use a recapitulação para guiar sua revisão do código e dos testes reais.",
        question5: "Onde os planos ficam salvos, e posso compartilhá-los?",
        answer5:
          "A instalação padrão conecta seu agente ao aplicativo Plans hospedado. Novos planos hospedados são privados até que você os compartilhe. Colegas de equipe podem revisar planos compartilhados no navegador; comentar exige uma conta. Fluxos de trabalho locais também estão disponíveis pelo guia de configuração.",
      },
      s001: "Captura de tela do modelo Plans",
      heroEyebrow: "Plans",
      heroTitle:
        "Veja o que seu agente de programação com IA planeja construir",
      heroDescription:
        "Plans é uma ferramenta de planejamento visual gratuita e de código aberto para revisar a abordagem do seu agente de programação, dar feedback e entender mudanças de código por meio de diagramas, wireframes e código anotado.",
      heroCta: "Planeje visualmente",
      useCasesHeading: "O que você pode fazer com o Plans?",
      useCasesBody:
        "Revise uma abordagem de implementação, avalie uma interface ou entenda uma mudança concluída com seu agente de programação com IA.",
      useCase1Title: "Revise a arquitetura antes da implementação",
      useCase1Body:
        "Peça ao seu agente de programação para diagramar um recurso ou refatoração proposta. Verifique o fluxo de dados, as dependências e os pontos de falha antes que ele comece a alterar o código.",
      useCase2Title: "Avalie mudanças de interface",
      useCase2Body:
        "Revise telas e fluxos de usuário propostos com seu agente de programação. Aponte estados ou interações ausentes e peça a ele para revisar o plano.",
      useCase3Title: "Entenda mudanças de código já concluídas",
      useCase3Body:
        "Peça ao seu agente de programação uma recapitulação visual de um pull request, commit ou branch. Revise as mudanças de comportamento e os arquivos afetados.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para visualizar, revisar e discutir",
      feature1Title: "Diagramas de arquitetura",
      feature1Body:
        "Mostre fluxos de solicitação, relações entre sistemas e modelos de dados dentro de um plano. Peça ao seu agente de programação com IA para atualizar os diagramas conforme a abordagem muda.",
      feature2Title: "Wireframes e protótipos",
      feature2Body:
        "Revise layouts de tela e opções de protótipo interativo junto com o plano de implementação. Dê feedback sobre a interface proposta antes de pedir ao seu agente para construí-la.",
      feature3Title: "Passo a passo de código anotado",
      feature3Body:
        "Leia arquivos de origem com notas por linha e explicações das mudanças. Use árvores de arquivos para ver onde o trabalho proposto se encaixa na base de código.",
      feature4Title: "Comentários e anotações",
      feature4Body:
        "Comente no texto ou fixe feedback em um ponto específico de um elemento visual. Direcione perguntas ao seu agente ou a um colega de equipe.",
      feature5Title: "Recapitulações visuais de código",
      feature5Body:
        "Use `/visual-recap` para transformar um pull request, commit, branch ou diff existente em um passo a passo com diagramas e explicações das mudanças.",
      feature6Title: "Compartilhamento e exportações",
      feature6Body:
        "Compartilhe um plano para que colegas de equipe revisem no navegador. Exporte-o como HTML, Markdown, JSON ou MDX quando precisar de uma cópia separada.",
      finalCtaHeading: "Revise sua próxima tarefa de programação visualmente",
      finalCtaBody:
        "Peça um plano ao seu agente, depois avaliem os detalhes juntos.",
      finalCtaButton: "Planeje visualmente",
    },
    slides: {
      faq: {
        question1: "O que é o Agent-Native Slides?",
        answer1:
          "Agent-Native Slides é um criador de apresentações de IA gratuito e de código aberto. Crie decks com a identidade da sua marca a partir das suas ideias e materiais de origem com um agente de IA, depois edite os slides você mesmo, apresente ou exporte para o PowerPoint.",
        question2: "Posso editar os slides depois que a IA os gera?",
        answer2:
          "Sim. Edite texto, layout e estilo diretamente no editor visual, ou peça ao agente de IA para revisar um slide selecionado. Você pode continuar refinando a apresentação depois do primeiro rascunho.",
        question3:
          "Posso criar uma apresentação a partir de um deck ou documento existente?",
        answer3:
          "Sim. Anexe um deck ou documento como material de referência para uma nova apresentação. Para trabalhar no deck existente propriamente dito, importe-o explicitamente. Revise os slides importados em busca de mudanças de layout ou imagens ausentes.",
        question4:
          "Posso usar minhas próprias cores de marca, fontes e logotipo?",
        answer4:
          "Sim. Aplique um design system com as cores, tipografia e logotipos da sua marca, e reutilize-o em vários decks. Você também pode fornecer uma apresentação de referência para guiar as escolhas de design do agente de IA.",
        question5:
          "Posso usar minha apresentação no PowerPoint ou no Google Slides?",
        answer5:
          "Exporte um arquivo PPTX para abrir no PowerPoint. Para usar a apresentação no Google Slides, importe esse arquivo lá. Revise fontes e layouts após a exportação, pois podem ser renderizados de forma diferente entre os editores.",
      },
      s001: "Captura de tela do modelo Slides",
      heroEyebrow: "Slides",
      heroTitle: "Crie apresentações com seu agente de IA",
      heroDescription:
        "Slides é um criador de apresentações de IA gratuito e de código aberto para criar decks com a identidade da sua marca a partir das suas ideias e materiais de origem, com slides que você mesmo pode editar.",
      heroCta: "Criar um deck",
      useCasesHeading: "O que você pode fazer com o Slides?",
      useCasesBody:
        "Prepare um pitch, apresente um plano ou compartilhe uma atualização. Dê ao seu agente de IA o material e o público que você tem em mente.",
      useCase1Title: "Criar apresentações de vendas e pitch",
      useCase1Body:
        "Transforme o briefing do seu produto em um deck para clientes em potencial ou investidores. Ajuste a narrativa ao público para quem você está apresentando.",
      useCase2Title: "Apresentar planos e estratégias",
      useCase2Body:
        "Dê ao seu agente de IA um briefing de estratégia ou plano de lançamento para transformar em slides que expliquem a direção e os próximos passos propostos.",
      useCase3Title: "Compartilhar atualizações do negócio",
      useCase3Body:
        "Transforme anotações de projetos ou relatórios de desempenho em uma apresentação que mostre o progresso, explique os resultados e destaque o que precisa de atenção.",
      keyFeaturesEyebrow: "Principais recursos",
      keyFeaturesHeading:
        "Tudo que você precisa para criar, editar e apresentar",
      feature1Title: "Geração de apresentações por IA",
      feature1Body:
        "Comece com um prompt, documento ou deck de referência. Dê ao seu agente de IA o tema e o público para construir a apresentação em torno deles.",
      feature2Title: "Edição por IA e visual",
      feature2Body:
        "Selecione o texto para que seu agente de IA o revise, ou edite texto, layout e estilo diretamente no slide você mesmo.",
      feature3Title: "Estilos de marca reutilizáveis",
      feature3Body:
        "Salve suas cores, fontes e logotipos em um design system. Aplique-o em vários decks para manter as apresentações consistentes com sua marca.",
      feature4Title: "Imagens e logotipos",
      feature4Body:
        "Peça ao seu agente de IA para gerar imagens, encontrar fotos ou procurar logotipos de empresas para usar nos seus slides.",
      feature5Title: "Colaboração em equipe",
      feature5Body:
        "Trabalhe em decks com colegas de equipe, deixe comentários em slides específicos e restaure uma versão anterior quando precisar.",
      feature6Title: "Apresentação e exportação",
      feature6Body:
        "Apresente em tela cheia com notas do apresentador, compartilhe um link de visualização ou exporte seu deck como um arquivo do PowerPoint.",
      finalCtaHeading: "Comece sua próxima apresentação",
      finalCtaBody: "Traga uma ideia, um briefing ou um deck já existente.",
      finalCtaButton: "Criar um deck",
      s002: "Descrever",
      s003: "Gerar",
      s004: "Refinar",
      s005: "Todos os modelos",
      s006Primary: "Apresentações de slides",
      s006Secondary: "Com sua marca e editáveis",
      s007: "Gere apresentações com a identidade da sua marca usando seu agente de IA, depois edite os slides você mesmo e exporte para qualquer lugar.",
      s008: "Experimentar",
      s009: "Como funciona",
      s010: "Tudo que você precisa",
      s011: "Um estúdio de apresentação completo com AI integrado.",
      s012: "Layouts de slides prontos",
      s013: "Use nossos modelos de slides iniciais. Crie e reutilize seus próprios modelos depois.",
      s014: "Edição visual + código",
      s015: "Clique para editar estilos, clique duas vezes para texto. Mude para HTML bruto para controle total.",
      s016: "Geração de imagens sem atrito",
      s017: "Use estilos de referência e diretrizes de marca. Escolha entre opções geradas pela AI do Gemini.",
      s018: "Pesquisa de logotipo e imagem",
      s019: "Pesquise logotipos de empresas via Logo.dev ou Brandfetch. Google Imagens para banco de imagens.",
      s020: "Reordenação de arrastar e soltar",
      s021: "Reordene os slides na barra lateral. Duplicar ou excluir com ações instantâneas.",
      s022: "Modo de apresentação",
      s023: "Tela inteira com navegação por teclado, controles de ocultação automática e anotações do orador.",
      s024: "Compartilhamento e colaboração",
      s025: "Gere links de compartilhamento para acesso somente leitura à apresentação. Histórico completo de desfazer/refazer com entradas rotuladas.",
      s026: "Compartilhe links com acesso somente leitura",
      s027: "Cmd+Z desfazer/refazer com histórico completo",
      s028: "Navegue para qualquer ponto da história",
      s029: "Refinamento Conversacional",
      s030: "O agente edita os slides diretamente e o UI é atualizado por meio da sincronização de sondagem.",
      s031: '"Torne o título maior"',
      s032: '"Adicionar um gráfico no slide 3"',
      s033: '"Mude o esquema de cores para azul"',
      s034: '"Adicionar notas do orador ao slide 5"',
      s035: "Como se compara",
      s036: "AI Geradores de slides",
      s037: "Editor visual",
      s038: "Sim, vinculado a modelo",
      s039: "Limitado/nenhum",
      s040: "Visual + código + agente",
      s041: "AI geração",
      s042: "Básico/nenhum",
      s043: "One-shot, rígido",
      s044: "Iterativo, conversacional",
      s045: "Geração de imagem",
      s046: "Básico",
      s047: "Personalização",
      s048: "Apenas temas",
      s049: "Somente aviso",
      s050: "Código fonte completo",
      s051: "Preços",
      s052: "Grátis / por assento",
      s053: "Assinatura",
      s054: "Gratuito e de código aberto",
      s055: "Crie uma apresentação de slides agora",
      s056: "Escolha suas preferências de design e insira um prompt para começar. Sempre grátis.",
      s057: "Leia os documentos",
      s058: "Ver todos os modelos",
      howItWorksDescribe:
        "Descreva seu tema, público e tom. Anexe uma apresentação de referência. Comece pela interface ou pelo seu próprio fluxo de trabalho de IA.",
      signInIntegration:
        "Entre para acessar o Slides por integração via webhook, MCP ou A2A.",
      signIn: "Entrar",
      tryNow: {
        step: "Etapa {{current}} de {{total}}",
        q1: "Que tipo de apresentação você precisa?",
        q1Pitch: "Pitch deck para investidores",
        q1Sales: "Apresentação de vendas para clientes",
        q1Talk: "Apoio para uma palestra ou aula ao vivo",
        q1Other: "Outra coisa",
        q1OtherPlaceholder: "Descreva o tipo de apresentação",
        q2Pitch: "Qual é a empresa e a rodada de captação?",
        q2Sales: "O que você está vendendo, e para quem?",
        q2Talk: "Sobre o que é a palestra, e quem está na sala?",
        q2Other: "O que a apresentação deve abordar?",
        q2Detail: "Digite anotações ou apenas me passe a URL de um site",
        q2Placeholder: "Anotações, ou https://example.com",
        q3: "Me dê um estilo para seguir",
        q3Detail: "Cole um site para servir de referência, ou escolha um clima",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "Sem site? Escolha um clima",
        q3VibeMinimal: "Minimalista e editorial",
        q3VibeBold: "Marcante e de alto contraste",
        q3VibeWarm: "Acolhedor e humano",
        q3VibeTechnical: "Técnico e denso em dados",
        answerAction: "Adicionar ao prompt",
        composerLabel: "Seu prompt",
        composerPlaceholder:
          "Descreva a apresentação que você quer, ou responda às perguntas acima.",
        promptTip: "Dica de prompt",
        promptPlaceholder:
          "Seja específico. Diga para quem é, cole suas notas ou faça referência a um design de site...",
        submit: "Gerar minha apresentação",
        readyHint: "Seu prompt está pronto — envie para o agente.",
        promptDeck: "Crie {{deck}}.",
        promptSubject: "Veja o que ela deve abordar: {{subject}}",
        promptStyleSite: "Use a aparência e o estilo de {{style}}.",
        promptStyleVibe: "Estilo: {{style}}.",
        promptClose:
          "Elabore a apresentação completa com notas do orador e, em seguida, me guie pelo roteiro.",
        deckPitch: "um pitch deck para investidores",
        deckSales: "uma apresentação de vendas para clientes",
        deckTalk: "uma apresentação de apoio para uma palestra ao vivo",
        designReference: "Referência de design",
        websiteUrl: "URL do site",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "Inspecionar site",
        crawlError:
          "Não foi possível inspecionar este site. Talvez ele bloqueie o acesso automatizado. Tente outra URL ou envie uma referência de design.",
        or: "ou",
        uploadDesignReference: "Enviar referência de design",
        importDesignSystem: "Importar sistema de design",
        loginDesignSystems: "Entre para gerenciar sistemas de design.",
        promptCreatePrefix: "Crie uma apresentação de",
        deckTypeLabel: "Tipo de apresentação",
        deckCapitalRaise: "captação de investimentos",
        deckOfferingMemorandum: "memorando de oferta",
        deckB2bSales: "vendas B2B",
        deckTeamMeeting: "pauta de reunião da equipe",
        deckLiveTalk: "apoio para palestra ao vivo",
        promptDeckFor: "para",
        promptTextShouldBe: "O texto deve ser",
        textAmountLabel: "Quantidade de texto",
        textMinimal: "mínimo",
        textBrief: "breve",
        textThorough: "detalhado",
        findingTitle: "título",
        findingDescription: "descrição",
        findingColors: "cores",
        findingFonts: "fontes",
        findingPrimaryColor: "cor principal",
        findingAccentColor: "cor de destaque",
        findingHeadingFont: "fonte dos títulos",
        findingBodyFont: "fonte do corpo",
        styleGuidePrefix: "Guia de estilo para",
      },
    },
  },
  skillsPage: {
    metaTitle:
      "Skills de agente - Visual Plan, Visual Recap e Visual Edit para agentes de codigo",
    metaDescription:
      "Instale skills com apps Agent-Native para seu agente de codigo usar planejamento visual, recaps de PR e edicao visual local.",
    metaOgDescription:
      "De comandos slash ao seu agente de codigo com apps Agent-Native que voce pode hospedar, inspecionar e customizar.",
    metaKeywords:
      "skills de agente, visual plan, visual recap, visual edit, agente de codigo, Claude Code, Codex, revisao de PR, planejamento, agent-native",
    heroTitle: "Dê novos superpoderes ao seu agente de codigo",
    heroBody:
      "Instale skills com apps Agent-Native que voce pode customizar por completo: planejamento visual antes da implementacao, recaps visuais de PR depois das mudancas e edicao visual de fluxos UI locais.",
    sectionTitle: "Skills com apps para agentes de codigo",
    sectionBody:
      "Use links de apps hospedados e compartilháveis, arquivos locais ou um app auto-hospedado/customizado; seu agente recebe instrucoes e a superficie MCP correspondente quando ela e necessaria.",
    ctaBody:
      "Funciona com Claude Code, Codex, Cursor, Pi, OpenCode, GitHub Copilot / VS Code e agentes de codigo similares.",
    readVisualPlansDocs: "Ler a documentacao do Visual Plans",
    browseTemplates: "Explorar templates",
    visualPlan: {
      name: "Plano visual",
      tagline: "Revise antes do codigo",
      description:
        "Transforma uma tarefa de codigo em um plano compartilhavel com diagramas, notas de arquivos e esbocos opcionais de UI.",
      feature1: "Veja o formato da implementacao antes das mudancas chegarem",
      feature2: "Comente, revise, aprove ou transfira",
      videoAriaLabel: "Video de demonstracao da skill Visual Plan",
    },
    visualRecap: {
      name: "Recap visual",
      tagline: "Revise depois das mudancas",
      description:
        "Transforma um PR ou git diff em um recap compartilhavel do que mudou e por que.",
      feature1: "Resume mudancas de schema, API e arquivos",
      feature2: "Opcionalmente publica um comentario fixo no PR",
      videoAriaLabel: "Video de demonstracao da skill Visual Recap",
    },
    visualEdit: {
      name: "Edicao visual",
      tagline: "Edite fluxos UI locais",
      description:
        "Abre um app localhost em execucao no Design como telas baseadas em URL para revisao e edicao visual.",
      feature1: "Organize fluxos de varias telas a partir de URLs ordenadas",
      feature2: "Inspecione, duplique e refine estados de rotas ao vivo",
      videoAriaLabel: "Video de demonstracao da skill Visual Edit",
    },
  },
  downloadPage: {
    metaTitle: "Baixe o Agent-Native para desktop",
    metaDescription:
      "Instale apps de código aberto e personalize-os com mods. Confira a disponibilidade do aplicativo para Mac, Windows e Linux.",
    getApp: "Obter {{app}}",
    alreadyInstalled: "Já tem o Agent-Native?",
    makeMod: "Crie seu próprio mod",
    pickModApp: "Abra Mods e escolha “Criar um mod” para {{app}}.",
    pickMod:
      "Abra Mods, escolha “Criar um mod” e selecione um aplicativo compatível.",
    describeMod: "Descreva a alteração ao seu agente e teste antes de salvar.",
    openMods: "Abrir Mods",
    setupApp: "{{app}} do seu jeito",
    setupIntro:
      "**Adicione recursos** e adapte o {{app}} à sua forma de trabalhar.",
    recommended: "Recomendado",
    getVia: "Obter via Agent-Native",
    customizeApp:
      "Personalize o {{app}} e **adicione recursos** descrevendo o que você quer.",
    appOnly: "Somente o app",
    standardWeb: "Abrir a versão padrão de {{app}}",
    standardWebNote:
      "Use {{app}} no navegador sem as ferramentas de personalização do Agent-Native.",
    appOnlyNote:
      "Baixe o {{app}} sem as ferramentas de personalização do Agent-Native.",
    viaTitle: "Obter {{app}} via Agent-Native",
    viaSetup:
      "Instale o Agent-Native primeiro. Depois adicione {{app}} e diga à IA o que você quer mudar.",
    finishSetup: "Conclua a configuração do {{app}}",
    standard: "Prefere a versão padrão?",
    downloadFrom: "Baixar de {{host}}",
    openListing: "Ver a página do {{app}}",
    backHere: "Depois, volte aqui.",
    chooseInstaller: "Escolha um instalador",
    openInstaller: "Instalar o Agent-Native",
    continueApp: "Continuar com {{app}}",
    returnHere: "Na página do {{app}}, selecione “Obter” para instalar o app.",
    openApp: "Abrir {{app}} no Agent-Native",
    otherDownloads: "Outros downloads",
    chooseMac:
      "Para ver qual é o chip do seu Mac, abra o menu Apple e escolha “Sobre Este Mac”.",
    downloading: "Baixando o Agent-Native",
    mobileTitle: "Continue no computador",
    shareDesktop: "Compartilhar link de download",
    mailApp: "Enviar o link pelo seu app de e-mail",
    emailTitle: "Baixe o Agent-Native para computador",
    emailHint:
      "Digite seu e-mail para receber um link de download para o seu computador.",
    emailSend: "Receber o link por e-mail",
    emailSent: "Confira o link de download na sua caixa de entrada.",
    emailError: "Não foi possível enviar o link. Tente novamente mais tarde.",
    emailBusy: "Enviando…",
    emailLimit: "Muitas solicitações. Tente novamente mais tarde.",
    emailAddress: "Endereço de e-mail",
    afterInstall: "Após a instalação",
    findApp: "Buscar {{app}} em Apps e mods",
    notAvailable: "Indisponível",
    cached: "Versão salva {{version}}.",
    getNotified: "Receber aviso",
    title: "Baixar Agent-Native",
    body: "Disponível para Mac com chip da Apple. Entre na lista de espera do Windows ou Linux abaixo para receber um e-mail quando sua versão estiver pronta.",
    bodyWithIntel:
      "Disponível para Mac com chip da Apple ou Intel. Entre na lista de espera do Windows ou Linux abaixo para receber um e-mail quando sua versão estiver pronta.",
    bodyWithLinux:
      "Disponível para {{mac}} e Linux. Entre na lista de espera do Windows abaixo para receber um e-mail quando sua versão estiver pronta.",
    bodyAvailable: "Disponível para {{platforms}}.",
    windowsEdgeWarning:
      "Se o Edge avisar que este download é incomum, clique com o botão direito no arquivo em Downloads e escolha Manter. Depois, abra o menu ao lado de Excluir e escolha Manter mesmo assim.",
    installWindows:
      "Abra o arquivo .exe baixado e siga as instruções do instalador.",
    installLinux:
      "Torne o arquivo .AppImage baixado executável com chmod +x e depois execute-o.",
    joined:
      "Você está na lista de espera. Avisaremos por e-mail quando estiver disponível.",
    openDesktop: "Abrir Agent-Native",
    downloadInstaller: "Baixar instalador",
    downloadStarted: "Download iniciado",
    installMac:
      "Abra o arquivo .dmg baixado, arraste o Agent-Native para Aplicativos e abra o app nessa pasta.",
    downloadAgain: "Não funcionou? Tente baixar novamente",
    loadError: "Não foi possível carregar o instalador desktop mais recente.",
    mountError:
      "A página de download para desktop não conseguiu encontrar seu caminho no workspace. Peça ao administrador do workspace para verificar a configuração do caminho do app.",
    checkingRelease: "Verificando a versão desktop mais recente...",
    retry: "Tentar novamente",
    unavailable: "Instalador indisponível para esta plataforma",
    allPlatforms: "Todas as plataformas",
    stable: "Estável",
    nightly: "Nightly",
    runFromSource: "Crie o seu",
    runFromSourceBody:
      "Crie um app Agent-Native pela linha de comando e execute-o localmente no macOS, Windows ou Linux.",
    comingSoon: "Em breve",
    platforms: {
      mac: {
        primary: "Baixar para Apple Silicon",
        primaryIntel: "Baixar para Intel",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Baixar para Windows (x64)",
        primaryArm64: "Baixar para Windows (arm64)",
      },
      linux: {
        primary: "Baixar para Linux (x64)",
        primaryArm64: "Baixar para Linux (arm64)",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "Recursos da marca",
    title: "Logotipos do Agent-Native",
    body: "Baixe os logotipos e símbolos oficiais para artigos, apresentações e projetos da comunidade. Os arquivos SVG permanecem nítidos em qualquer tamanho e aceitam fundos transparentes.",
    horizontal: {
      title: "Logotipo horizontal",
      body: "A composição recomendada para cabeçalhos de artigos, sites, apresentações e outros espaços largos.",
    },
    symbol: {
      title: "Símbolo",
      body: "Use o símbolo isolado em avatares, ícones de aplicativos e espaços compactos.",
    },
    lightBackground: "Para fundos claros",
    darkBackground: "Para fundos escuros",
    downloadSvg: "Baixar SVG",
    usage: {
      title: "Uso da marca",
      clear: {
        title: "Mantenha a clareza",
        body: "Preserve as proporções do logotipo e deixe espaço livre suficiente ao redor dele.",
      },
      contrast: {
        title: "Escolha pelo contraste",
        body: "Use a versão escura em fundos claros e a versão clara em fundos escuros.",
      },
      original: {
        title: "Use a arte original",
        body: "Não altere as cores, recorte, gire, estique ou reorganize o logotipo ou o símbolo.",
      },
    },
  },
  legal: {
    lastUpdated: "Última atualização: {{date}}",
    resources: {
      eyebrow: "Recursos jurídicos",
      title: "Recursos jurídicos do Agent-Native",
      intro:
        "Políticas jurídicas independentes do Agent-Native para aplicações e serviços hospedados.",
      agentNative: {
        title: "Políticas do Agent-Native",
        body: "Estas páginas adaptam o conjunto de políticas compartilhado ao projeto open source e aos exemplos hospedados do Agent-Native.",
        terms: "Termos de Serviço do Agent-Native",
        privacy: "Política de Privacidade do Agent-Native",
      },
      builder: {
        title: "Políticas adicionais do serviço hospedado",
        body: "Estas cópias locais abrangem uso aceitável, recursos de IA, regras da plataforma, suspensão e remoção, direitos autorais e solicitações de autoridades. A versão em inglês prevalece.",
      },
      links: {
        terms: "Contrato de Serviços SaaS",
        privacy: "Política de Privacidade",
        acceptableUse: "Política de Uso Aceitável",
        aiTerms: "Termos de IA",
        platformRules: "Regras da Plataforma",
        takedown: "Política de Suspensão, Remoção e Tratamento de Dados",
        lawEnforcement: "Política para Solicitações de Autoridades Policiais",
      },
      notIncluded: {
        title: "Condições comerciais não incluídas",
        body: "O Agent-Native não tem planos pagos nem contrato empresarial. Materiais comerciais como SLAs empresariais, termos de suporte, DPAs, adendos de segurança, termos de serviços profissionais e taxas não estão incluídos.",
      },
    },
    privacy: {
      eyebrow: "Política de Privacidade",
      title: "Agent-Native aplicativos hospedados",
      intro:
        "Esta política explica como Builder.io coleta, usa, compartilha e retém dados quando opera aplicativos hospedados Agent-Native, modelos hospedados, demonstrações e extensões oficiais de navegador.",
      scopeCards: {
        hosted: {
          title: "Aplicativos hospedados",
          body: "Coberto quando Builder.io opera o serviço Agent-Native ou modelo hospedado para você.",
        },
        openSource: {
          title: "Código aberto",
          body: "Não coberto para o uso do próprio código-fonte licenciado por MIT.",
        },
        selfHosted: {
          title: "Auto-hospedado",
          body: "Não coberto para bifurcações, personalizações ou implantações operadas por terceiros.",
        },
      },
      sections: {
        scope: "Escopo",
        information: "Informações que coletamos",
        cookies: "Cookies e analytics",
        clipsExtension: "Extensão Chrome do Agent-Native Clips",
        use: "Como usamos as informações",
        sharing: "Compartilhamento e terceiros",
        chromeLimitedUse: "Chrome Web Store uso limitado",
        retention: "Retenção e exclusão",
        security: "Segurança",
        changes: "Mudanças e contato",
      },
      paragraphs: {
        scope1:
          "Agent-Native é de código aberto e o código-fonte está disponível sob a licença MIT. Esta política se aplica apenas a aplicativos e serviços hospedados operados por Builder.io para usuários Agent-Native. Ele não se aplica ao uso do código por outra pessoa, incluindo bifurcações, modelos personalizados, implantações privadas ou versões auto-hospedadas. Se você operar sua própria implantação, será responsável por suas próprias práticas de dados e política de privacidade.",
        scope2Prefix:
          "Esta política destina-se a complementar a visão mais ampla de Builder.io",
        scope2Suffix:
          "para comportamento do aplicativo hospedado Agent-Native.",
        cookies:
          "O site de documentação e os aplicativos hospedados do Agent-Native podem usar cookies necessários para autenticação e segurança, armazenamento de preferências como idioma ou tema e tecnologias de analytics configuradas. O site de documentação pode carregar o Google Analytics ou o Google Tag Manager quando configurados pela implantação, e o serviço hospedado pode usar analytics próprios para medir a confiabilidade e o uso de recursos. Não usamos o conteúdo de aplicativos hospedados para publicidade de terceiros. Você pode controlar cookies nas configurações do navegador, embora desativar os cookies necessários possa impedir o login ou outros recursos.",
        clips1:
          "O Agent-Native Clips Chrome extension ajuda você a iniciar gravações baseadas no navegador e, quando ativado, anexar diagnósticos do navegador a um clipe. Ele pode coletar a fonte de captura selecionada, mídia de câmera e microfone que você escolhe incluir, o título e URL da guia ativa e o estado de autenticação necessário para conectar a extensão ao Clips hospedado.",
        clips2:
          "Os logs do desenvolvedor são opcionais. Quando ativada, a extensão pode coletar mensagens de console editadas, exceções JavaScript e metadados fetch/XHR, como método, URL, status, tempo e detalhes de falha da guia selecionada enquanto uma gravação está ativa. A extensão não foi projetada para coletar órgãos de solicitação, órgãos de resposta, cookies ou cabeçalhos de autorização.",
        clipsAnchor:
          "Para divulgações Chrome Web Store, use esta seção como âncora de extensão da política de privacidade:",
        sharing1:
          "Não vendemos dados de aplicativos hospedados em Agent-Native nem os usamos para publicidade de terceiros. Compartilhamos dados com provedores de serviços que ajudam a operar o serviço hospedado, como infraestrutura em nuvem, armazenamento, autenticação, e-mail, observabilidade, AI e provedores de transcrição, quando esses serviços são necessários para o recurso que você usa.",
        sharing2:
          "Quando você conecta uma integração, o aplicativo hospedado pode enviar ou receber dados desse provedor de acordo com sua configuração e os próprios termos do provedor. Também poderemos divulgar informações quando necessário para segurança, prevenção de abusos, conformidade legal ou para proteger os usuários e o serviço.",
        chromeLimitedUse:
          "Para Agent-Native Clips Chrome extension, nosso uso das informações recebidas de Chrome extension APIs segue a Política de Dados do Usuário de Chrome Web Store, incluindo os requisitos de Uso Limitado. A atividade do navegador coletada pela extensão é usada para fornecer o fluxo de trabalho de gravação e diagnóstico voltado para o usuário, e não para publicidade, revenda, avaliação de crédito ou criação de perfil não relacionado.",
        retention1:
          "Retemos dados de aplicativos hospedados pelo tempo necessário para fornecer o serviço, manter o histórico do espaço de trabalho, cumprir obrigações, resolver disputas ou melhorar a confiabilidade e a segurança. Os usuários podem excluir clipes, documentos, recursos e outros conteúdos de aplicativos hospedados por meio dos controles de aplicativos relevantes, quando disponíveis.",
        retention2:
          "O conteúdo excluído pode permanecer em backups, logs ou registros de auditoria por um período limitado antes de ser removido de acordo com cronogramas de retenção operacional.",
        security:
          "Usamos salvaguardas administrativas, técnicas e organizacionais razoáveis projetadas para proteger dados de aplicativos hospedados, incluindo controles de acesso, criptografia de transporte, monitoramento e práticas de segurança operacional. Nenhum serviço online pode garantir segurança perfeita, portanto os usuários devem evitar incluir segredos ou informações confidenciais em gravações ou prompts, a menos que pretendam compartilhar essas informações com o aplicativo hospedado.",
        changes1:
          "Poderemos atualizar esta política à medida que os aplicativos hospedados em Agent-Native mudarem. A data atualizada na parte superior da página mostra quando a política foi revisada pela última vez.",
        changes2Prefix:
          "Para solicitações ou dúvidas sobre privacidade, entre em contato com Builder.io através dos canais de suporte e privacidade listados no",
      },
      dataCategories: {
        account: {
          title: "Informações da conta e do espaço de trabalho",
          body: "Nome, endereço de e-mail, associação à organização, identificadores de autenticação e configurações do aplicativo usados para fazer login e manter os espaços de trabalho hospedados separados.",
        },
        hostedContent: {
          title: "Conteúdo do aplicativo hospedado",
          body: "Content você cria ou carrega modelos Agent-Native hospedados, como gravações, transcrições, documentos, comentários, tarefas, prompts, respostas do agente, arquivos e configuração.",
        },
        integrations: {
          title: "Dados de integração conectados",
          body: "Dados de serviços que você escolhe conectar, como calendário, Slack, e-mail, armazenamento ou ferramentas de desenvolvedor, limitados aos escopos e fluxos de trabalho mostrados no aplicativo hospedado.",
        },
        usage: {
          title: "Uso e dados técnicos",
          body: "Dispositivo, navegador, endereço IP, logs de diagnóstico, uso de páginas e recursos, erros e eventos de segurança usados para operar, proteger e melhorar serviços hospedados.",
        },
      },
      uses: {
        provide:
          "Forneça, sincronize e opere aplicativos Agent-Native hospedados e seus fluxos de trabalho de agentes.",
        transform:
          "Grave, transcreva, resuma, pesquise, compartilhe ou transforme conteúdo quando você solicitar que o aplicativo hospedado faça isso.",
        auth: "Autentique usuários, gerencie organizações, aplique controles de acesso e evite abusos.",
        support:
          "Depure incidentes, forneça suporte, meça a confiabilidade e melhore a experiência do produto hospedado.",
        comply: "Cumpra as obrigações legais, de segurança e de plataforma.",
      },
      links: {
        builderPrivacy: "Política de Privacidade",
        builderPrivacyFull: "Builder.io Política de Privacidade",
      },
    },
    about: {
      eyebrow: "Sobre o Agent-Native",
      title: "Apps de código aberto para agentes e pessoas",
      intro:
        "Agent-Native é um framework de código aberto para criar aplicações em que agentes de IA e interfaces compartilham as mesmas ações, dados e estado da aplicação.",
      sections: {
        project: {
          title: "Um modelo operacional compartilhado",
          body: "O Agent-Native trata o agente e a interface como parceiros iguais. Uma ação pode alimentar um controle de UI, uma ferramenta do agente, uma rota HTTP, uma capacidade MCP ou A2A, um comando de CLI e um fluxo auditável. O estado SQL compartilhado mantém a visão humana e a do agente alinhadas.",
        },
        openSource: {
          title: "Código aberto por padrão",
          body: "O código-fonte está disponível sob a licença MIT no repositório BuilderIO/agent-native. Desenvolvedores podem inspecioná-lo, executá-lo localmente, escolher seus provedores de banco e modelos e adaptá-lo ao produto. Os serviços hospedados são operados separadamente de forks e implantações próprias.",
        },
        hosted: {
          title: "Hospedado e autohospedado",
          body: "A Builder.io opera as aplicações hospedadas e a documentação do Agent-Native em agent-native.com. O framework também atende equipes que querem implantar e manter suas próprias aplicações. Os contratos de ações, limites de acesso, instruções de agentes e protocolos públicos podem ser revisados no código e na documentação.",
        },
        community: {
          title: "Construído em público",
          body: "O projeto é desenvolvido abertamente por meio de issues, pull requests, documentação e da comunidade Agent-Native. Leia a documentação para entender a arquitetura, consulte o código para verificar uma implementação ou participe da comunidade para discutir um caso de uso e contribuir.",
        },
      },
    },
    contact: {
      eyebrow: "Contato",
      title: "Entre em contato com a Builder.io sobre o Agent-Native",
      intro:
        "Use os canais de suporte, código e comunidade para fazer perguntas, relatar problemas, sugerir melhorias ou comunicar uma preocupação de segurança sobre o Agent-Native.",
      emailLabel: "Enviar e-mail para support@builder.io",
      sections: {
        support: {
          title: "Suporte do produto e do serviço hospedado",
          body: "Para dúvidas sobre uma aplicação hospedada, acesso à conta, um problema na documentação ou um comportamento que você não consegue resolver, escreva para support@builder.io. Inclua a URL pública, uma descrição reproduzível e identificadores relevantes. Não envie senhas, chaves de API, tokens bearer ou dados privados de clientes.",
        },
        source: {
          title: "Projeto de código aberto e comunidade",
          body: "Use o repositório no GitHub para bugs no código, propostas, pull requests e discussões de implementação. O Discord é útil para perguntas que se beneficiam da conversa com outros desenvolvedores. Pesquise primeiro as issues e a documentação para fornecer o contexto necessário aos mantenedores.",
        },
        security: {
          title: "Relatos de segurança",
          body: "Não divulgue uma vulnerabilidade sem correção em uma issue ou chat público. Entre em contato com a Builder.io pelo canal de segurança disponível e forneça apenas os detalhes necessários para reproduzir e avaliar o relato. Mantenha credenciais, dados privados e material de exploração fora do suporte comum.",
        },
        legal: {
          title: "Legal e privacidade",
          body: "Para dúvidas de privacidade, consulte a política de privacidade do Agent-Native e os recursos legais da Builder.io antes de falar com o suporte. A Builder.io, Inc. fica em 95 3rd Street, 2nd Floor, San Francisco, CA 94103, Estados Unidos. Os termos do serviço hospedado e as responsabilidades de autohospedagem estão nos Termos de Serviço.",
        },
      },
    },
    terms: {
      eyebrow: "Termos de Serviço",
      title: "Agent-Native aplicativos hospedados",
      intro:
        "Estes termos se aplicam quando Builder.io opera aplicativos hospedados Agent-Native, modelos hospedados, demonstrações e serviços hospedados oficiais para você.",
      scopeCards: {
        hosted: {
          title: "Aplicativos hospedados",
          body: "Coberto quando você usa um aplicativo ou modelo Agent-Native operado por Builder.io.",
        },
        openSource: {
          title: "Código aberto",
          body: "O código-fonte licenciado por MIT permanece disponível sob sua licença de código aberto.",
        },
        selfHosted: {
          title: "Auto-hospedado",
          body: "Implantações separadas operadas por você ou por outra pessoa não são serviços hospedados Builder.io.",
        },
      },
      sections: {
        scope: "Escopo e termos relacionados",
        hostedService: "Serviço hospedado",
        accounts: "Contas e espaços de trabalho",
        content: "Seu conteúdo e permissões",
        agents: "Agentes, saídas AI e integrações",
        acceptableUse: "Uso aceitável",
        openSource: "Código aberto e auto-hospedagem",
        suspension: "Suspensão e rescisão",
        disclaimers: "Isenções de responsabilidade e responsabilidade",
        changes: "Mudanças e contato",
      },
      paragraphs: {
        scope1:
          "Agent-Native é de código aberto e seu código-fonte está disponível sob a licença MIT. Estes termos se aplicam apenas a aplicativos e serviços hospedados operados por Builder.io para usuários Agent-Native. Eles não regem forks, modelos personalizados, implantações privadas ou versões auto-hospedadas operadas fora de Builder.io.",
        scope2Prefix:
          "Estes termos complementam a visão mais ampla de Builder.io",
        scope2Middle: "e o Agent-Native",
        scope2Suffix:
          "Se você usar um aplicativo Agent-Native hospedado em nome de uma empresa ou organização, você declara ter autoridade para aceitar estes termos para essa organização.",
        scope3:
          "O Agent-Native não tem planos pagos nem assinaturas de hospedagem pagas. Termos comerciais da Builder.io, como formulários de pedido, tarifas, suporte empresarial, níveis de serviço e aditivos de tratamento de dados, não fazem parte desta oferta, salvo se acordados separadamente por escrito.",
        hostedService:
          "Builder.io pode fornecer aplicativos Agent-Native hospedados, modelos, demonstrações, espaços de trabalho compartilhados, extensões de navegador e fluxos de trabalho de agentes relacionados. O serviço hospedado pode ser atualizado, limitado, suspenso ou descontinuado à medida que o produto evolui.",
        accounts1:
          "Você é responsável pela precisão das informações da conta, pelas atividades em sua conta e por manter as credenciais seguras. Os aplicativos Agent-Native hospedados podem incluir recursos de organização, convites, recursos compartilhados, integrações conectadas e controles de acesso específicos do aplicativo. Convide apenas usuários e conecte serviços que você está autorizado a usar.",
        accounts2:
          "Se você acredita que uma conta, espaço de trabalho, integração ou recurso compartilhado foi comprometido ou utilizado indevidamente, entre em contato com o suporte Builder.io imediatamente.",
        content1:
          "Você retém a propriedade do conteúdo que cria, carrega, grava, importa ou conecta a aplicativos Agent-Native hospedados. Você concede a Builder.io a permissão limitada necessária para hospedar, processar, transmitir, exibir, transformar, analisar e armazenar esse conteúdo para que o aplicativo hospedado e seus fluxos de trabalho de agente possam operar.",
        content2:
          "Você é responsável por ter os direitos e permissões necessários para conteúdo, gravações, prompts, arquivos, credenciais e dados de integração conectados que você fornece ao serviço.",
        agents1:
          "Aplicativos Agent-Native hospedados podem executar agentes, ferramentas, automações e integrações de provedores AI conforme sua solicitação. A saída gerada por AI pode ser incompleta, imprecisa ou inadequada para um uso específico. Revise resultados, ações, exportações e mensagens importantes antes de confiar neles.",
        agents2:
          "Quando você conecta serviços de terceiros, o uso desses serviços permanece sujeito aos seus próprios termos, limites, permissões e práticas de privacidade.",
        openSource:
          "Estes termos não alteram a licença de código aberto do código Agent-Native. Se você baixar, bifurcar, modificar ou auto-hospedar Agent-Native, a licença MIT e os termos que você definiu para sua própria implantação regerão esse uso. Você é responsável pela segurança, privacidade, conformidade, operações e suporte ao usuário para implantações que você opera.",
        suspensionPrefix:
          "Builder.io pode suspender ou restringir o acesso aos serviços hospedados Agent-Native quando necessário para proteger os usuários, cumprir a lei, prevenir abusos, lidar com riscos de segurança ou operar o serviço. Você pode parar de usar o serviço hospedado a qualquer momento. Alguns dados podem permanecer em backups, logs ou registros de auditoria por um período limitado, conforme descrito no",
        disclaimers1:
          "Os serviços hospedados Agent-Native são fornecidos no estado em que se encontram e conforme disponíveis, sujeitos à lei aplicável e a qualquer acordo escrito separado que você tenha com Builder.io. Builder.io não garante que aplicativos hospedados, integrações, automações ou saídas AI serão ininterruptos, livres de erros ou atenderão a todos os requisitos.",
        disclaimers2Prefix:
          "Na extensão máxima permitida por lei, a responsabilidade de Builder.io pelos serviços Agent-Native hospedados é limitada conforme descrito no documento mais amplo de Builder.io",
        disclaimers2Suffix:
          "ou outro acordo por escrito que se aplique ao seu uso.",
        changes1:
          "Podemos atualizar estes termos à medida que os aplicativos hospedados em Agent-Native mudam. A data atualizada no topo da página mostra quando os termos foram revisados ​​pela última vez.",
        changes2Prefix:
          "Para dúvidas sobre estes termos, entre em contato com Builder.io através dos canais de suporte listados em Builder.io",
      },
      hostedServicePoints: {
        create:
          "Crie e opere espaços de trabalho Agent-Native hospedados e aplicativos de modelo.",
        workflows:
          "Execute fluxos de trabalho, ações, automações e integrações de agentes que você escolher usar.",
        store:
          "Armazene o conteúdo do aplicativo hospedado, as configurações, os dados da organização e o estado da conta conectada necessários para fornecer o serviço.",
        improve:
          "Meça, proteja, depure e melhore os serviços Agent-Native hospedados.",
      },
      acceptableUse: {
        laws: "Não use aplicativos Agent-Native hospedados para violar leis, infringir direitos ou prejudicar pessoas ou sistemas.",
        bypass:
          "Não tente contornar controles de acesso, limites de taxas, limites de segurança ou isolamento de locatários.",
        malware:
          "Não carregue malware, material de roubo de credenciais ou conteúdo projetado para interromper o serviço.",
        spam: "Não use o serviço para enviar spam, raspar sem autorização ou abusar de provedores conectados.",
        sensitive:
          "Não coloque segredos ou dados confidenciais regulamentados em aplicativos hospedados, a menos que você esteja autorizado e o aplicativo seja apropriado para esse uso.",
      },
      links: {
        builderTerms: "Termos de Serviço",
        privacyPolicy: "Política de Privacidade",
      },
    },
  },
  nav: {
    mods: "Mods",
    cli: "CLI",
    legacyApps: "Apps antigas",
    headlessApps: "Apps sem interface",
    modStart: "Início rápido",
    modManage: "Gerenciar apps e mods",
    modPublish: "Criar e publicar mods",
    modReference: "Referência da CLI",
    overview: "Visão geral",
    coreArchitecture: "Arquitetura principal",
    dataAuthGovernance: "Dados, autenticação e governança",
    usingYourAgent: "Usar seu Agent",
    agentResources: "Recursos do Agente",
    integrations: "Integrações",
    advancedRuntime: "Avançado: estender o runtime",
    templatesSection: "Apps",
    gettingStarted: "Primeiros passos",
    createWithAgent: "Criar com um agente",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "O que é Agent-Native?",
    agentSurfaces: "Superfícies do Agent",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "Conceitos principais",
    agentNativeToolkit: "Toolkit",
    toolkitOverview: "Visão geral",
    toolkitFoundations: "Fundamentos",
    toolkitUiPrimitives: "Primitivas de UI",
    customDesignSystem: "Sistemas de design personalizados",
    toolkitEditorsCanvases: "Editores e canvases",
    toolkitContextKnowledge: "Contexto e conhecimento",
    toolkitSharing: "Compartilhamento",
    toolkitCollaboration: "Colaboração",
    toolkitSettings: "Configurações",
    toolkitOrgTeam: "Organização e equipe",
    toolkitSetupConnections: "Configuração e conexões",
    toolkitCommandNavigation: "Comando e navegação",
    toolkitResources: "Recursos",
    toolkitAgentUx: "UX do agente",
    toolkitDashboard: "Painel",
    toolkitChatHistory: "Histórico de chats",
    toolkitAgentPage: "Página do agente",
    toolkitNotifications: "Notificações",
    toolkitHistory: "Histórico",
    toolkitCommentsReview: "Comentários e revisão",
    toolkitObservability: "Observabilidade",
    featureKits: "Kits de recursos",
    appChrome: "Estrutura do app",
    capabilityPackages: "Pacotes de capacidade",
    capabilityPackagesOverview: "Visão geral",
    packageLifecycle: "Ciclo de vida de pacotes",
    versioningAndStability: "Versionamento e estabilidade",
    templatesOverview: "Modelos",
    pureAgentApps: "Apps focados em automação",
    faq: "FAQ",
    server: "Servidor",
    serverOverview: "Visão geral",
    serverMiddleware: "Middleware",
    serverPlugins: "Plugins",
    serverRoutes: "Rotas",
    client: "Cliente",
    clientOverview: "Visão geral",
    clientDataSync: "Dados e sincronização",
    clientAgentChat: "Chat do Agent",
    clientAdvanced: "Avançado",
    clientSyncInternals: "Sincronização interna",
    clientEntryPoints: "Pontos de entrada",
    routing: "Roteamento",
    actions: "Ações",
    actionsPackageSection: "Pacote Actions",
    actionsPackageOverview: "Visão geral",
    actionsPackageQuickstart: "Início rápido",
    actionsPackageWhy: "Por que Actions?",
    actionsPackageIntegrations: "Integrações",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue e Nuxt",
    actionsPackageSvelte: "Svelte e SvelteKit",
    actionsPackageServers: "Outros frameworks e servidores",
    actionsPackageSurfaces: "CLI, MCP e SDKs de IA",
    actionsPackageAuthMigration: "Autenticação e migração",
    actionsPackageBeyond: "Além de Actions",
    actionsOverview: "Visão geral",
    actionsDefining: "Definindo ações",
    actionsAccessControl: "Acesso e Autorização",
    actionsRunContext: "Contexto de Execução",
    actionsOtherSurfaces: "Outras Superfícies",
    actionsAdvanced: "Avançado e legado",
    actionsAgentTools: "Acesso do Agente em Produção",
    publicAgentWeb: "Agent Web público",
    database: "Banco de dados",
    databaseProviders: "Provedores de banco de dados",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "Internacionalização",
    localFileMode: "Modo de arquivos locais",
    fileUploads: "Uploads de arquivos",
    stagedUploads: "Uploads em etapas",
    deployment: "Deploy",
    deploymentOverview: "Visão geral",
    deploymentProviders: "Provedores de hospedagem",
    deploymentProduction: "Produção e avançado",
    deployAnApp: "Fazer deploy de um app",
    workspaceDeployment: "Deploy do Workspace",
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
    deploymentOtherPlatforms: "Outras Plataformas",
    ssrCaching: "Cache de SSR",
    deploymentEnvironmentVariables: "Deploy: Variáveis de Ambiente",
    updatingUiInProduction: "Atualizando a UI em Produção",
    environmentVariables: "Variáveis de ambiente",
    telemetry: "Telemetria",
    progress: "Progresso",
    authentication: "Autenticação",
    multiTenancy: "Multilocação",
    organizationsTeamsPermissions: "Organizações, equipes e permissões",
    administeredDeployments: "Implantações administradas",
    securityDataScoping: "Segurança e escopo de dados",
    sharingPrivacy: "Compartilhamento e privacidade",
    trackingAnalytics: "Tracking e analytics",
    auditLog: "Log de auditoria",
    doctorCodeChecks: "Doctor (verificações de código)",
    observability: "Observabilidade",
    recorder: "Gravador",
    observationalMemory: "Memória observacional",
    ciEvalGate: "Gate de evals no CI",
    usingYourAgentOverview: "Visão geral",
    contextAwareness: "Consciência de contexto",
    agentMentions: "Menções ao Agent",
    voiceInput: "Entrada por voz",
    dropInAgent: "Agent drop-in",
    componentApi: "API de componentes",
    nativeChatUi: "UI de chat nativa",
    agentkit: "AgentKit",
    generativeUi: "UI generativa",
    realTimeCollaboration: "Colaboração em tempo real",
    agentResourcesOverview: "Visão geral dos recursos do agente",
    skills: "Habilidades",
    customAgentsTeams: "Agents e equipes personalizados",
    workspaceGovernance: "Governança do workspace",
    recurringJobs: "Jobs recorrentes",
    automations: "Automações",
    compareFrameworks: "Comparar frameworks",
    dataPrograms: "Programas de dados",
    multiAppWorkspaces: "Workspaces multi-app",
    onboardingApiKeys: "Onboarding e chaves API",
    messaging: "Mensagens (Slack, Email...)",
    messagingRecipes: "Receitas de mensagens",
    messagingInternals: "Internos de mensagens",
    dispatch: "Dispatch",
    portal: "Portal",
    a2aProtocol: "Protocolo A2A",
    mcpClients: "Clientes MCP (adicionar ferramentas)",
    httpApi: "API HTTP (chamar ações)",
    mcpServer: "Servidor MCP (expor seu app)",
    externalAgents: "Agents externos (conectar host)",
    externalAgentsCatalog: "Catálogo de agents externos",
    mcpApps: "MCP Apps (UIs inline)",
    webMcp: "WebMCP (ferramentas do navegador)",
    crossAppSso: "SSO entre apps",
    notifications: "Notificações",
    automationConnectors: "Conectores de fluxo de trabalho",
    workspaceConnections: "Conexões do workspace",
    creatingTemplates: "Criar templates",
    syncingTemplateChanges: "Sincronizar alterações de templates",
    writingAgentInstructions: "Escrever instruções de Agent",
    embeddingSdk: "SDK de incorporação",
    agentNativeCodeUi: "UI de código Agent-Native",
    harnessAgents: "Agentes com harness",
    adapters: "Adaptadores",
    cliAdapters: "Adaptadores CLI",
    processors: "Processadores in-loop",
    durableResume: "Retomada durável",
    durableBackgroundRuns: "Execuções em segundo plano duráveis",
    blueprintInstaller: "Instalador Blueprint",
    chat: "Chat",
    chatOverview: "Visão geral",
    chatFeatures: "Funcionalidades",
    chatAgent: "Conversar com o Agent",
    chatIntegrations: "Uso entre apps",
    chatDevelopers: "Guia do desenvolvedor",
    calendar: "Calendário",
    calendarOverview: "Visão geral",
    calendarAgent: "Conversar com o Agent",
    calendarFeatures: "Funcionalidades",
    calendarIntegrations: "Uso entre apps",
    calendarDevelopers: "Guia do desenvolvedor",
    content: "Conteúdo",
    contentOverview: "Visão geral",
    contentEditing: "Escrever e organizar",
    contentDatabases: "Coleções e formulários",
    contentSync: "Arquivos locais e sincronização",
    contentDevelopers: "Guia do desenvolvedor",
    plans: "Plans",
    visualPlans: "Planos visuais",
    planReviewWorkflow: "Revisão e comentários",
    planAutomations: "Eventos e automações",
    planLocalAndDesktop: "Arquivos locais e desktop",
    planDevelopers: "Guia do desenvolvedor",
    appSkills: "Skills do app",
    turnIntoApp: "Transformar em app",
    prVisualRecap: "Recap visual de PR",
    planPluginMarketplace: "Plugin Plan e marketplace",
    slides: "Slides",
    slidesOverview: "Visão geral",
    slidesFeatures: "Funcionalidades",
    slidesAgent: "Conversar com o Agent",
    slidesIntegrations: "Uso entre apps",
    slidesDevelopers: "Guia do desenvolvedor",
    analytics: "Analises",
    analyticsOverview: "Visão geral",
    analyticsDashboards: "Painéis e análises",
    analyticsConnectors: "Conectar fontes de dados",
    analyticsMonitoringAndSessions: "Monitoramento e gravações de sessão",
    analyticsDevelopers: "Guia do desenvolvedor",
    mail: "E-mail",
    mailOverview: "Visão geral",
    mailAgent: "Conversar com o Agent",
    mailInbox: "Caixa de entrada e automações",
    mailDraftsAndQueue: "Rascunhos e agendamento",
    mailDevelopers: "Guia do desenvolvedor",
    clips: "Clips",
    clipsOverview: "Visão geral",
    clipsFeatures: "Funcionalidades",
    clipsAgent: "Conversar com o Agent",
    clipsIntegrations: "Uso entre apps",
    clipsDevelopers: "Guia do desenvolvedor",
    clipsEmbed: "Inserir o Clips",
    assets: "Assets",
    assetsOverview: "Visão geral",
    assetsGeneration: "Gerar e refinar",
    assetsPresets: "Predefinições",
    assetsIntegrations: "Uso entre apps",
    assetsDevelopers: "Guia do desenvolvedor",
    design: "Design",
    designOverview: "Visão geral",
    designFeatures: "Funcionalidades",
    designAgent: "Conversar com o Agent",
    designIntegrations: "Uso entre apps",
    designDevelopers: "Guia do desenvolvedor",
    dispatchOverview: "Visão geral",
    dispatchFeatures: "Funcionalidades",
    dispatchAgent: "Conversar com o Agent",
    dispatchIntegrations: "Uso entre apps",
    dispatchDevelopers: "Guia do desenvolvedor",
    dispatchReference: "Referência de ações e dados",
    forms: "Formularios",
    formsOverview: "Visão geral",
    formsFeatures: "Funcionalidades",
    formsAgent: "Conversar com o Agent",
    formsIntegrations: "Uso entre apps",
    docsComponents: "Docs Components",
    formsDevelopers: "Guia do desenvolvedor",
    onThisPage: "Nesta página",
    apps: "Apps",
    sections: "Seções",
    sourcesAndGrading: "Fontes e avaliação",
    license: "Licença",
    credits: "Créditos",
    relatedGuides: "Guias relacionados",
    appReview: "Análise do {{app}}",
    relatedLinks: "Links relacionados",
  },
  desktopHome: {
    title: "Apps que se {{word}} a cada pessoa.",
    word: "adaptam",
    intro:
      "Instale apps gratuitos e de código aberto e mude-os com seu próprio agente de IA ou com mods da comunidade.",
    explore: "Explorar apps",
    heroVideo:
      "Agent-Native Desktop com Apps e mods aberto ao lado de um chat com o agente",
    frictionTitle: "Deixe o app do seu jeito. Mantenha-o atualizado.",
    frictionBody:
      "Agentes de IA conseguem editar o código, mas a configuração, os builds e as atualizações continuam com você.",
    onYourOwn: "Por conta própria",
    withAgentNative: "Com o Agent-Native",
    routeStart: "App de código aberto",
    routeEnd: "Seu app personalizado",
    clone: "Clonar",
    setUp: "Configurar",
    edit: "Editar",
    build: "Compilar",
    debug: "Depurar",
    rebuild: "Recompilar",
    update: "Atualizar",
    pick: "Escolher",
    prompt: "Pedir",
    use: "Usar",
    appsTitle: "Instale apps grátis e personalizáveis sem limites.",
    appsBody:
      "Esboce um design, edite fotos, escreva código ou navegue na web.",
    benchmarksBody:
      "Não sabe qual escolher? Avalie e compare apps de código aberto aqui.",
    benchmarksLink: "Ver os benchmarks",
    subscriptionTitle: "Use sua assinatura atual",
    subscriptionBody:
      "Use seu plano do ChatGPT com o Codex ou o do Claude com o Claude Code. O Agent-Native também funciona com Antigravity, Muse Code, Grok Build, OpenCode e outros.",
    changeTitle: "Peça uma mudança ao seu agente",
    changeBody:
      "Descreva o que você quer com suas próprias palavras. Seu agente faz a alteração direto no app.",
    changeVideo: "Um agente muda o {{app}} a partir de um pedido no chat",
    modsTitle: "Instale mods da comunidade",
    modsBody:
      "Um mod é uma mudança que alguém fez e compartilhou. Pegue um com um clique ou compartilhe o seu.",
    browseMods: "Ver todos os mods",
    modVideo: "Um mod da comunidade é instalado no {{app}}",
    agentTitle: "Um agente para todos os seus apps",
    agentBody: "Seu agente lê em um app e age em outro. Sem copiar e colar.",
    agentVideo: "Um agente lê em um app e age em outro",
    pauseFilm: "Pausar animação",
    playFilm: "Reproduzir animação",
    endTitle: "Deixe cada app do seu jeito",
    endBody: "Porque ninguém usa um app do mesmo jeito.",
    source: "O Agent-Native Desktop é {{link}}.",
    sourceLink: "gratuito e de código aberto",
  },
  speed: {
    timedApart:
      "{{app}} e {{original}} foram cronometrados em testes separados, por isso suas notas de velocidade não podem ser comparadas diretamente.",
    stepsOnly:
      "Esses tempos cobrem apenas as etapas mostradas. Pequenas diferenças podem vir da atividade em segundo plano.",
    linkedTests:
      "O {{shared}} participou de dois testes, e o usamos para colocar {{extra}} na mesma escala do teste com {{other}}. Isso supõe que a diferença entre {{extra}} e {{shared}} seria a mesma nessas tarefas.",
    separateTests:
      "{{shared}} aparece em duas comparações. Sua nota vem do teste com {{other}}. A nota de {{extra}} vem de um teste separado contra {{shared}}.",
    timedVersion:
      "Os tempos de {{app}} são para {{timed}}. Não cronometramos {{checked}}, a versão que cobre a maior parte desta página.",
    timedMacDocs:
      "Cronometramos {{app}} {{timed}} em um Mac. A maioria das demais verificações desta página vem da documentação da versão {{checked}}.",
    lightroomClassicTimed:
      "Cronometramos o Lightroom Classic, o aplicativo para computador incluído no mesmo plano da Adobe. Não cronometramos o aplicativo Lightroom mais recente, porque ele abre a biblioteca da conta conectada. A nota de velocidade do Lightroom Classic conta para a pontuação geral do Lightroom.",
    lightroomClassicGrade:
      "O darktable recebeu um C, e o Lightroom Classic, o RawTherapee e o LightCraft receberam um D. O darktable foi o mais rápido para clarear as fotos, e o Lightroom Classic, para exportá-las. O Lightroom Classic foi o que mais demorou para mostrar uma pasta nova, o RawTherapee o que mais demorou para clarear as fotos, e o LightCraft, de longe, o que mais demorou para exportá-las.",
    designAppsTimed:
      "Cronometramos FigCraft, OpenPencil e o nosso Agent-Native Design com desenhos simples que criamos. Com seus arquivos, os resultados podem ser diferentes. FigCraft e Design rodaram a partir do Mac de teste, então os tempos deles não incluem o carregamento do app.",
    taskAppsTimed:
      "Medimos os tempos do Super Productivity e do Vikunja no Chrome, no mesmo Mac, com 3.000 tarefas. O Todoist limita cada projeto a 300 tarefas em aberto.",
    whiteboardAppsTimed:
      "Testamos apenas o tldraw e o Excalidraw em páginas de teste locais que criamos, com 3.240 assentos por mapa. O AFFiNE ficou fora do teste.",
    drawioTimed:
      "O draw.io recebeu B, muito perto de A. Fez 89,9 pontos, e o A começa em 90. Ao excluir uma rodada de cada vez, a pontuação variou de 89,79 a 90,15. Ou seja, está bem no limite entre B e A. Avaliamos o draw.io em comparação com o Excalidraw usando oito mapas de 3.240 assentos cada. Os dois editores rodaram localmente e sem conexão com a internet. O Lucidchart ficou fora do teste. A nota A do Excalidraw vem de outro teste com o tldraw.",
    noteAudioCheck:
      "O A do Audacity é incerto. Estas notas vêm de Macs separados do mesmo modelo. Uma conferência dos três apps em um único Mac, em 31 de dezembro, deu B ao Audacity (89,0 contra 92,8 aqui). Durante as cinco rodadas dela, um reconhecimento de texto sem relação com o teste ficou em execução, usando em média cerca de um núcleo do processador, com efeito desconhecido. As notas publicadas não mudaram.",
    noteHalfSizeRecordings:
      "No Final Cut Pro, Kdenlive, FilmCraft e Shotcut, as gravações em metade do tamanho podem ter deixado passar pequenas mudanças no fim da abertura e dos saltos, então as notas de velocidade deles podem mudar.",
    mailAppsTimed:
      "Nossas notas de velocidade para o MailCraft e o Thunderbird comparam apenas esses dois apps, no Linux, com 100,000 mensagens inventadas. Cronometramos o app para desktop do MailCraft no Linux. O Outlook não estava nesse teste.",
  },
  grades: {
    noScores: "Esses apps não têm pontuação nesta comparação.",
    seeResults: "Ver os resultados de edição",
    notGradedWeighted:
      "Sem nota: {{columns}}. Esta pontuação é uma média ponderada das outras notas.",
    app: "App",
    tableLabel: "Notas de cada app",
    about: "Sobre estas notas",
    notGraded: "Sem nota",
    howWeGrade: "Como avaliamos",
    price: "Preço",
    customization: "Personalização",
    levelFullSource: "Código-fonte completo",
    levelExtensions: "Extensões",
    levelSettings: "Configurações",
    oneNoteImportUnavailable:
      "No Agent-Native, o NoteCraft não conseguiu importar arquivos do OneNote.",
    noImport: "Apenas abertura · sem importação",
    overallBreakdown: "Como a nota geral do {{app}} é composta",
    scoreBreakdown: "Como a pontuação do {{app}} é composta por enquanto",
    gradeWeight: "{{n}}% da nota",
    scoreWeight: "{{n}}% da pontuação",
    importChecks: "{{passed}} de {{total}} verificações de importação",
    amplitudeImport:
      "O PostHog importou os 10 eventos e os 5 usuários e passou em 248 verificações de propriedades, mas os 10 eventos mostraram a versão do sistema operacional do importador em vez da do visitante.",
    openingCount: "{{passed}} de {{total}} arquivos · Apenas abertura",
    otherFilesCount:
      "{{passed}} de {{total}} arquivos diferentes · Apenas abertura",
    fileCount: "{{passed}} de {{total}} arquivos",
    dueDateCount:
      "{{passed}} de {{total}} tarefas mantiveram a data de vencimento correta",
    folderCopyCount:
      "{{passed}} de {{total}} cópias de pastas coincidiram com as do Finder",
    folderZipCount:
      "{{passed}} de {{total}} cópias de pastas e tarefas ZIP iguais às do Finder",
    saveProjectCount:
      "{{passed}} de {{total}} projetos, apenas fidelidade ao salvar",
    openFormatCount:
      "{{passed}} de {{total}} · apenas abertura de arquivos {{format}}",
    otherFormatCount:
      "{{passed}} de {{total}} arquivos {{format}} diferentes, apenas abertura",
    themeColorCount: "{{passed}} de {{total}} temas, apenas cores salvas",
    chatJsonCount: "{{passed}} de {{total}} conversas, apenas importação JSON",
    blankLineCount:
      "{{passed}} de {{total}} projetos, apenas salvamento exato de linhas em branco",
    skillFileCount:
      "{{passed}} de {{total}} arquivos de habilidades, apenas abertura",
    markdownTextCount:
      "{{passed}} de {{total}} arquivos Markdown, apenas texto",
    markdownIndexCount:
      "{{passed}} de {{total}} arquivos Markdown, apenas indexação",
    separateFileTest:
      "Este teste separado não conta para a nota geral nem para os rankings.",
    quickTake: "Resumo rápido",
    bookmarkCount: "{{passed}} de {{total}} favoritos",
    importAfterEffectsHyperFrames:
      "O HyperFrames não abre projetos do After Effects (.aep).",
    importPremiereProFilmCraft:
      "A edição web do FilmCraft não é compatível com projetos do Premiere Pro (.prproj).",
    importPremiereProKdenlive:
      "O Kdenlive no Mac não é compatível com a abertura direta de arquivos de projeto do Premiere Pro (.prproj).",
    importPremiereProShotcut: "Este app não abre projetos do Premiere Pro.",
    importCapcutFilmCraft:
      "A edição web do FilmCraft não abre projetos do CapCut.",
    importCapcutKdenlive:
      "O Kdenlive não abre projetos do CapCut como linhas do tempo editáveis.",
    importCapcutShotcut: "Este app não abre projetos do CapCut.",
    importFinalCutProKdenlive: "Este app não abre projetos do Final Cut Pro.",
    importTldrawExcalidraw: "Este app não abre arquivos do tldraw.",
    importPowerpointOpenSlide: "Este app não abre arquivos do PowerPoint.",
    importOmnigraffleExcalidraw: "Este app não abre arquivos do OmniGraffle.",
    importOmnigraffleGraphvizOnline:
      "Este app não abre arquivos do OmniGraffle porque o editor espera texto em DOT. Ambos os arquivos .graffle que testamos geraram um erro de sintaxe.",
    importAbletonLiveopenDAW: "Este app não abre Sets do Ableton Live.",
    importSubstance3dDesignerMaterialMaker:
      "Este app não abre projetos do Substance 3D Designer.",
    importAppleNotesMemos:
      "O Memos não importa arquivos Markdown do Apple Notes.",
    importGmailAgentNativeMail:
      "O Agent-Native Mail não tem como abrir arquivos de e-mail (.eml ou .mbox).",
    importTodoistSuperProductivity:
      "O Super Productivity no Agent-Native não importa arquivos CSV do Todoist nem abre o importador do Todoist. O app para Mac do fabricante importou nossas tarefas e manteve suas datas.",
    importAmplitudeUmami: "O Umami não tem como importar eventos do Amplitude.",
    notYetGraded: "Ainda sem nota",
    noLongerAvailable: "Não está mais disponível",
    doesNotApply: "Não se aplica",
    native: "Formato nativo",
    nativeNote: "É o formato do próprio {{app}}, então não há o que avaliar.",
    weightedOther:
      "{{app}}: a nota geral é uma média ponderada das outras notas.",
    borderline: "no limite",
    borderlineNote:
      "{{column}} ({{app}}): Esta nota está no limite. A pontuação varia de {{low}} a {{high}} com uma rodada omitida.",
    roundOmitted: "com uma rodada omitida",
    rangeTo: "a",
  },
  reviewMods: {
    further: "Personalize ainda mais o {{name}}",
    across: "Personalize estes apps",
    agent:
      "Com o Agent-Native, você pode personalizar {{name}} pedindo alterações ao seu agente ou instalando mods da comunidade.",
    prompt:
      "Em Mods, escolha **Make a mod** e diga ao seu agente o que quer mudar e onde a mudança deve aparecer.",
    more: "Mais mods",
    filter: "Filtrar mods por app",
    modsTitle: "Mods",
    seeAllMods: "Ver todos os mods",
    whatAreMods: "O que são mods?",
    modIntroTarget:
      "Descreva o que você quer **adicionar ou alterar** no {{name}} e o Agent-Native criará um mod para você. Você também pode **instalar um mod da comunidade** abaixo.",
    modIntroExisting:
      "**Adicione recursos** com mods da comunidade no Agent-Native.",
    modIntroPaused: "Os mods funcionam no Agent-Native.",
    modIntroUnavailable:
      "Descreva no Agent-Native o recurso que você quer **adicionar ao {{name}}**. Ainda não é possível instalar os mods abaixo.",
  },
  guideSections: {
    switchHeading: "O que posso levar do {{from}} para o {{apps}}?",
    chartScale:
      "Cada gráfico tem sua própria escala, então compare os números, não a altura das barras. “Geralmente” é o valor do meio entre as semanas ou os meses em que houve algo.",
    downloadMeasurements: "Baixar {{count}} medições (CSV)",
    publisherImage: "Imagem do desenvolvedor",
    appWithMod: "{{app}} com o mod {{mod}}",
    moreHighlightsOne: "Mais {{count}} destaque de relato de usuário",
    moreHighlightsOther: "Mais {{count}} destaques de relatos de usuários",
    whatPeopleLike: "O que as pessoas gostam",
    whatPeopleDislike: "O que as pessoas não gostam",
    faqs: "Perguntas frequentes",
    sourcePrefix: "Fonte: ",
    sourcesPrefix: "Fontes: ",
    sourceLink: "fonte",
    performanceTitle: "Desempenho",
    shorterBarsFaster: "Barras mais curtas são mais rápidas",
    medianShorterBarsFaster:
      "Tempo mediano · Barras mais curtas são mais rápidas",
    howWeTimed: "Como medimos o tempo",
    showAllTimings: "Mostrar todos os tempos",
    hideTimings: "Ocultar tempos",
    speedByTask: "Velocidade por tarefa",
    roundOne: "{{count}} rodada",
    roundOther: "{{count}} rodadas",
    activeDevelopment: "Desenvolvimento ativo",
    howWeGradeDevelopment: "Como avaliamos o desenvolvimento",
    dataAndMethod: "Dados e metodologia",
    moreTasks: "Mais tarefas",
    performanceComparison: "Comparação de desempenho",
    methodology: "Metodologia",
    testSetup: "Configuração do teste, código e resultados",
    testDetails: "Detalhes do teste",
    updatedMonth: "Última atualização: {{month}}",
    excelSample:
      "Avaliado em 20 pastas de trabalho publicadas por outras pessoas. Duas das 20 são arquivos de exemplo que uma biblioteca de software mantém para seus próprios testes.",
    univerExcel:
      "A edição gratuita não consegue abrir nem salvar arquivos do Excel. O fabricante vende isso como parte da versão paga, e não encontramos nenhuma forma de fazer isso nos menus do app.",
    univerSheets:
      "A edição gratuita não consegue abrir nem salvar arquivos do Excel, incluindo os que você baixa do Google Sheets. O fabricante vende isso como parte da versão paga, e não encontramos nenhuma forma de fazer isso nos menus do app.",
    sheetsSample:
      "A nota cobre abrir pastas de trabalho do Excel com o conteúdo certo. Ela não cobre gráficos, imagens, cores nem salvar alterações de volta no Google Sheets.",
    developmentRule:
      "Apps de código aberto: olhamos o código mesclado nas últimas 26 semanas, ou desde o início do app, se for mais novo. 60% da nota é quanto trabalho de verdade entrou: pull requests mesclados e mudanças diretas, cada um contado uma vez. 40% é em quantas semanas houve algum. Bots, arquivos gerados, traduções e ajustes mínimos não contam. Apps de código fechado: contamos as melhorias de verdade que o fabricante anunciou de dezembro de 2025 a novembro de 2026. 60% da nota é quantas foram, com nota máxima a partir de 12. 40% é em quantos meses houve alguma, com nota máxima a partir de seis. Um mês só com correções documentadas vale metade.",
    developmentLimits:
      "Nos apps de código aberto, uma mudança de 100 linhas de código ou mais conta como uma, e de 10 a 99 linhas como meia. Uma semana conta no máximo 20. Nos de código fechado, uma única atualização anual sem mais nada não passa de C. Um app encerrado ou que não lançou nada recebe F. Um app que ainda não terminamos de contar mantém a nota anterior.",
  },
  gradePreview: {
    takeaway: {
      weekAll: "O código muda toda semana.",
      weekNew: "O código mudou toda semana desde o início.",
      weekAlmost: "O código muda quase toda semana.",
      weekMost: "O código muda na maioria das semanas.",
      weekHalf: "O código muda em cerca de metade das semanas.",
      weekRare: "O código só muda de vez em quando.",
      weekFew: "O código mudou em apenas {{busy}} de {{total}} semanas.",
      weekNone: "Não houve mudanças contadas nestas {{total}} semanas.",
      monthAll:
        "Houve melhorias todos os meses, geralmente cerca de {{usual}} por mês.",
      monthAllLeast:
        "Houve melhorias todos os meses, geralmente {{usual}} ou mais por mês.",
      monthEvery: "Houve melhorias todos os meses.",
      monthSome:
        "Houve melhorias em {{busy}} de {{total}} meses, geralmente cerca de {{usual}} em cada um.",
      monthSomeLeast:
        "Houve melhorias em pelo menos {{busy}} de {{total}} meses, geralmente {{usual}} ou mais em cada um.",
      monthFew: "Houve melhorias em apenas {{busy}} de {{total}} meses.",
      monthLeast: "Houve melhorias em pelo menos {{busy}} de {{total}} meses.",
      monthGaps:
        "Encontramos {{found}} melhorias em {{busy}} de {{total}} meses. Não conseguimos consultar {{unread}} meses, então pode haver mais melhorias.",
      monthFixes: "Só saíram correções, sem melhorias.",
      monthNone: "Nenhuma melhoria foi anunciada nestes {{total}} meses.",
      monthUnread:
        "Não encontramos melhorias nos meses que conseguimos consultar.",
    },
    week: "Mudanças contadas por semana",
    month: "Melhorias anunciadas por mês",
    weekScale: "Barra mais alta: {{count}} por semana",
    monthScale: "Barra mais alta: {{count}} por mês",
    changes: "Mudanças contadas",
    improvements: "Melhorias",
    notRead: "Não conseguimos consultar este mês",
    notReadKey: "Meses que não conseguimos consultar",
    unread: "{{date}}: não conseguimos consultar este mês",
    activity: {
      fromChangeLog:
        "O draw.io publica cada versão como uma única mudança de código, então contamos as melhorias do registro de alterações.",
      shipsVsCode:
        "Este app distribui o editor de código aberto VS Code, da Microsoft, então contamos o trabalho feito nele.",
      fromNotes:
        "O ONLYOFFICE publica o código em lotes, então contamos as melhorias das notas de versão.",
      pullRequests:
        "Pull requests mesclados nas mesmas semanas: {{merged}}. Abertos: {{opened}}.",
      newApp:
        "Este app tem menos de 26 semanas, então contamos cada semana completa desde o início.",
      fixMonths: "Meses só com correções: {{months}}.",
      open: "Mudanças contadas: {{changes}}. Semanas com pelo menos uma: {{busy}} de {{weeks}}.",
      closed:
        "Melhorias anunciadas de dezembro de 2025 a novembro de 2026: {{count}}. Meses com alguma: {{months}}.",
      closedAtLeast:
        "Melhorias anunciadas de dezembro de 2025 a novembro de 2026: pelo menos {{count}}. Meses com alguma: pelo menos {{months}}.",
      fixOnly: "Só saíram correções de dezembro de 2025 a novembro de 2026.",
      ended: "Foi encerrado em {{date}}.",
      nothing: "Nada saiu de dezembro de 2025 a novembro de 2026.",
      kept: "Ainda não terminamos de contar o trabalho recente, então a nota anterior continua.",
      uncounted: "Ainda não contamos o trabalho recente do {{app}}.",
    },
    weekOf: "Semana de {{date}}. Mudanças contadas: {{count}}",
    inMonth: "{{date}}. Melhorias: {{count}}",
    similarScores:
      "Números muito diferentes podem dar pontuações parecidas. A partir de certa quantidade, mais mudanças ou melhorias não somam nada, e o trabalho constante também conta.",
    weeklyChanges: "Mudanças contadas por semana, de {{from}} a {{to}}.",
    can: "O que {{app}} pode fazer",
    half: "Suporte parcial ou um mod conta como metade.",
    share:
      "Uma nota precisa de 3 relatos em primeira mão. Menos de 10 é uma amostra pequena. Relatos mistos contam como metade.",
    noFeatures:
      "Ainda não verificamos recursos suficientes de {{app}} para avaliá-los.",
    noFiles: "{{app}} não tem nota de arquivos.",
    untested:
      "Comparamos as outras opções com {{app}}. Não testamos as cópias que ele salva, então ele não tem nota própria.",
    tested: "Testamos com arquivos {{format}}.",
    noTimes: "{{app}} não tem nota de velocidade.",
    separateTimes: "A nota de velocidade de {{app}} vem de um teste separado.",
    separateWith:
      "{{app}} foi cronometrado em um teste separado com {{others}}.",
    times: "Quanto tempo cada tarefa levou",
    faster: "Menor é mais rápido.",
    fewReports: "Uma nota precisa de 3 relatos.",
    reports: "O que as pessoas dizem sobre {{app}}",
    gone: "{{app}} não está mais disponível, então não tem pontuação geral.",
    goFeatures: "Ver a tabela de recursos",
    goCompatibility: "Ver os testes de arquivos",
    goPerformance: "Ver os testes de velocidade",
    goDevelopment: "Ver o desenvolvimento ativo",
    goFeedback: "Ver o que as pessoas dizem",
    fileTestPhotoshop:
      "{{passed}} de {{total}} modelos publicados pareceram corretos no app e novamente no Photoshop depois de salvar.",
    fileTestVsCode:
      "{{passed}} de {{total}} extensões que procuramos estavam disponíveis.",
    importChecksSentence: "{{passed}} de {{total}} verificações de importação.",
    openingOnlySentence: "{{passed}} de {{total}} arquivos, somente abertura.",
    fileSampleNote:
      "Uma nota precisa de 10 arquivos com resultados claros. Amostras pequenas são menos confiáveis.",
    reportPositive: "positivo",
    reportMixed: "misto",
    reportNegative: "negativo",
    feedbackShare: "{{total}} relatos ({{pct}}% positivos)",
    feedbackOneReport: "1 relato",
    feedbackNoReports: "Nenhum relato público ainda",
    borderlineRange:
      "Esta nota está no limite. A pontuação vai de {{low}} a {{high}} com uma rodada excluída.",
    partlyTested: "{{done}}% testado.",
    theGood: "O lado bom",
    theBad: "O lado ruim",
  },
  col: {
    overall: "Geral",
    features: "Recursos",
    compatibility: "Compatibilidade",
    performance: "Desempenho",
    userFeedback: "Feedback dos usuários",
    development: "Desenvolvimento",
    rawSupport: "Suporte a RAW",
  },
  status: {
    notTested: "Não testado",
    notGraded: "Sem nota",
    notCompared: "Não comparado",
    cantTestYet: "Ainda não dá para testar",
    tooFewReports: "Poucos relatos",
    notEnoughReviews: "Ainda não há avaliações suficientes",
    new: "Novo",
    noDatedReleases: "Sem lançamentos com data",
    couldntCheck: "Não foi possível verificar",
    doesNotApply: "Não se aplica",
    noLongerAvailable: "Não está mais disponível",
  },
  section: {
    interface: "Os apps",
    recommendation: "Vale a pena trocar?",
    questions: "Perguntas frequentes",
    matrix: "Recursos",
    fileCompatibility: "Compatibilidade",
    performance: "Desempenho",
    workflows: "Como é usar?",
    prices: "Preço",
    reports: "Feedback dos usuários",
    development: "Desenvolvimento",
    customization: "Personalização",
    editorMods: "Mods",
    mods: "Mods",
    scoring: "Como avaliamos",
  },
  prices: {
    heading: "Quanto custa?",
    free: "Grátis",
    freeTier: "Plano grátis",
    freeNonCommercial: "Grátis para uso não comercial",
    freeAppHosted: "App grátis com 10 GB de hospedagem grátis",
    freeAppAi: "App grátis, a IA pode ser paga",
    freeServerExtra: "Software grátis, servidor à parte",
    includedWithMac: "Incluído no Mac",
    unavailable: "Indisponível",
    perMonth: "{{price}} por mês",
    perYear: "{{price}} por ano",
    once: "{{price}} uma única vez",
  },
  features: {
    gradedCount:
      "A nota considera {{core}} funções principais. As outras {{extra}} aparecem apenas para consulta.",
    showAllFeatures: "Mostrar todos os {{count}} recursos",
    showAllTasks: "Mostrar todas as {{count}} tarefas",
    heading: "Comparação de recursos",
    feature: "Recurso",
    supported: "Com suporte",
    partial: "Parcial",
    unavailable: "Indisponível",
    unverified: "Não verificado",
    withMod: "Com mod",
    showSummary: "Mostrar resumo",
    seeFullReport: "Ver todos os recursos",
    permalink: "Link para este recurso",
    scroll: "Deslize sobre a tabela para ver todos os apps.",
    method: "Como verificamos o suporte aos recursos",
    diagramTests: "Resultados da biblioteca de diagramas",
    handsOn: "Teste prático",
    source: "Fonte",
    mod: "Mod",
    additionalHeading: "Recursos adicionais",
    showFirstFeatures: "Mostrar os primeiros {{limit}} recursos",
    showFirstTasks: "Mostrar as primeiras {{limit}} tarefas",
  },
  psdFidelity: {
    seeAll: "Ver todos os {{summary}}",
    resultFiles: "{{count}} arquivos e resultados",
    viewSourceFile: "Ver arquivo de origem",
    sample: "Escolha um arquivo de exemplo",
    psdHeading: "Compatibilidade com PSD",
    exampleScope:
      "Compare a cor das nuvens de poeira neste exemplo separado, uma foto em camadas da Nebulosa de Ômega.",
    omegaName: "Nebulosa de Ômega",
    omegaSourceLabel: "Baixar o projeto do Hubble",
    omegaResultText:
      "Ocultar o ajuste na exposição vermelha deixou as nuvens de poeira quentes azuis nos dois editores.",
    omegaOriginal: "Original",
    omegaPhotoCraftMac: "PhotoCraft para Mac",
    templateMethod:
      "Os modelos são arquivos gratuitos do Photoshop de dois sites de design. Os apps eram a edição web do PhotoCraft 0.24.6 e o Compositor 1.9.5. Comparamos a aparência de cada modelo no app e no Photoshop. Depois, fizemos uma alteração no app, salvamos um PSD e o comparamos no Photoshop com a mesma alteração feita lá. Um script verificou se cada alteração estava presente. Dois revisores de IA compararam as imagens sem saber qual app as criou. Quando discordaram, um terceiro decidiu. Planejávamos 20 modelos, mas só 19 passaram nas nossas verificações. Um download era maior que o nosso limite habitual de 100 MB. Depois que outros ficaram de fora, aumentamos o limite para 250 MB para incluí-lo. Principais problemas nos modelos que falharam no PhotoCraft: textura, brilho ou sombreamento ausente ou mais plano ao abrir o arquivo (3). Nos três casos, a cópia salva ficou correta no Photoshop. Principais problemas nos modelos que falharam no Compositor: textura, luz ou sombreamento ausente ou mais plano (7) e cores claramente diferentes (2).",
    gradeLabel:
      "O PhotoCraft passou em 17 dos 22 arquivos elegíveis para comparação. O Compositor passou em nove. Cinco desses nove voltaram menos editáveis: um ajuste de cor foi descartado, ou Smart Objects, formas ou camadas de preenchimento viraram pixels comuns. Estes {{total}} pequenos arquivos de exemplo não contam para a nota.",
    soloGrade:
      "Estes {{total}} arquivos de amostra pequenos não contam para a nota. Mudanças de matiz e saturação ainda podem parecer diferentes no Photoshop.",
    soloHandoff:
      "Todos os 26 PSDs do PhotoCraft reabriram no Photoshop com suas camadas. A única edição foi uma camada vazia, portanto esses resultados não cobrem alterações em máscaras, texto ou filtros.",
    handoff: "Como os dois apps para Mac se comparam",
    existing:
      "Todos os 26 arquivos salvos no PhotoCraft reabriram no Photoshop. A única edição foi uma camada vazia. Padrões e ajustes de Matiz/Saturação ainda podiam alterar as cores.",
    breakdown: "Diferenças de cor em {{total}} arquivos PSD",
    uncounted: "Esses resultados não cobrem imagens 32-bit nem pranchetas.",
    identical: "Idêntico",
    accepted: "Pequenas diferenças",
    outside: "Diferenças maiores",
    psdGrade: "PhotoCraft · Diferença máxima",
    compositorPsdGrade: "Compositor · Diferença máxima",
    pass: "Aprovado",
    fail: "Reprovado",
    unscored: "Não comparado",
    rejected: "Rejeitado",
    exact: "Exato",
    sizeDiffers: "Tamanho diferente",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "Como verificamos esses arquivos",
    compareCode: "Código de comparação de pixels",
    comparison:
      "Um PSD pode parecer correto e ainda ser mais difícil de editar. Para ser aprovado, a imagem precisava parecer correta nos dois editores e manter uma camada adicionada ao voltar para o Photoshop.",
    compositor:
      "O Compositor não conseguiu abrir os três arquivos 32-bit. Ele avisou sobre a maioria das alterações, ignorou camadas de Brilho/Contraste, Exposição, Inverter e Limiar e não mostrou efeito visível para Curvas.",
    posterScope:
      "Em exemplos separados, o Compositor 2.1.1 alterou as cores da nebulosa e cortou o nome da cidade, enquanto a versão 1.9.5 transformou o título de um pôster em pixels na exportação. Usamos o app do PhotoCraft para Mac nas comparações de nome da cidade, máscara, recorte e pincel.",
    sampleScope:
      "Cada um dos 26 arquivos de exemplo de código aberto isola um recurso, portanto esses resultados não mostram como projetos grandes abrem. Nossa única edição no PhotoCraft 0.24.6 ou no Compositor 2.1.1 para Mac foi uma camada vazia, então não testamos alterações em máscaras, texto ou filtros.",
    exclusions:
      "Três arquivos 32-bit precisavam de uma comparação de cores diferente, e uma prancheta foi exportada em tamanhos diferentes. Excluímos esses quatro.",
    photoshopMisses:
      "No teste original do PhotoCraft, cerca de um pixel em dez excedeu o limite em padrões e Matiz/Saturação. As outras três diferenças envolveram máscaras, recorte e mesclagem. Quando retestamos o arquivo de Matiz/Saturação no Agent-Native Desktop 0.2.2541, a proporção de pixels com mais de oito níveis de diferença em relação à imagem salva pelo Photoshop caiu de 10,25% para 2,33%. As cores à esquerda ainda diferiam.",
    omegaResult:
      "Com o ajuste de exposição vermelha oculto, as exportações da Nebulosa de Ômega no Photoshop e no PhotoCraft para Mac diferiram em no máximo seis níveis por canal de cor.",
    thresholdKey:
      "O número abaixo de Aprovado ou Reprovado mostra a maior diferença de cor, seja no app ou de volta no Photoshop depois de salvar. Esses exemplos são separados da arte acima.",
    psdMethod:
      "Comparamos os valores de vermelho, verde e azul de cada pixel em uma escala de 0 a 255. As porcentagens abaixo mostram quanto da exportação do PhotoCraft diferiu em mais de oito níveis em qualquer canal.",
    compositorCopies:
      "O Compositor 2.1.1 abriu 23 dos mesmos 26 arquivos, ignorando camadas de Brilho/Contraste, Exposição, Inverter e Limiar e sem mostrar efeito para Curvas. Não salvamos cópias que já pareciam erradas.",
    psdFile: "PSD de origem",
    threshold: "PhotoCraft · Área fora da tolerância",
    whatWeChecked: "O que verificamos",
    switchHeading: "O que posso trazer do Photoshop para {{apps}}?",
    switchOr: "{{a}} ou {{b}}",
    switchBring: "O que você traz",
    switchLead:
      "**Confira primeiro sombras, textura e brilho.** Nem o PhotoCraft nem o Compositor reproduzem todos os efeitos do Photoshop.",
    switchRowTemplates: "Modelos do Photoshop",
    switchLookedRight: "{{passed}} de {{total}} pareceram corretos",
    switchRowLayer: "Mover ou ocultar uma camada neles",
    switchKeptEditable: "Mantido, ainda editável",
    switchKeptLessEditable: "Mantido, mas menos editável",
    switchRow32Bit: "PSDs 32-bit",
    switchOpenedSmall: "Abriu nosso pequeno arquivo de teste",
    switchDidntOpen: "Não abriu",
    switchNoteWebSamples:
      "**A maioria das cores coincide ou fica perto.** Alguns dos nossos arquivos de amostra pequenos pareceram claramente diferentes, então confira qualquer cor em que você não possa errar. ",
    switchNoteResultsLink: "Resultados",
    switchNoteBackInPs:
      "**Um arquivo pode parecer diferente no PhotoCraft e ainda ficar certo ao voltar para o Photoshop.** Confira suas próprias edições lá antes de devolver um arquivo. ",
    switchNoteBackInPsLink: "Arquivos de volta no Photoshop",
    photoshopVerdict:
      "**Escolha o PhotoCraft para camadas e atalhos familiares.** Você pode devolver um PSD em camadas para revisões, mas confira primeiro no Photoshop.\n\nEscolha o Compositor para edições rápidas no Mac se preferir um espaço de trabalho mais simples e geralmente entregar uma imagem finalizada. Escolha o GIMP para filtros e scripts.\n\nMantenha o Photoshop quando um cliente precisar que cada parte de um PSD continue editável ou quando sua equipe depender de plug-ins, ações ou mockups reutilizáveis com Smart Objects.",
    furtherReading: "Leitura complementar",
    viewSources: "Ver fontes",
    hideSources: "Ocultar fontes",
    voiceLabel: "Um mockup de cartão de visitas nos dois editores",
    voiceBody:
      "No teste da Polygonus, o Photoshop CC 2015 ainda conseguiu editar o texto e os Smart Objects depois que o PhotoCraft salvou o arquivo. Editar o texto dentro do PhotoCraft 0.23.1 redefiniu a formatação.",
    source0: "Testes de compatibilidade PSD do PhotoCraft",
    source1: "Lacunas de plug-ins e formatos do PhotoCraft",
    source2: "Teste de reabertura no Photoshop com PhotoCraft 0.15.1",
    source3: "Guia da Adobe sobre Smart Objects",
    source4: "Processamento em lote no Photoshop",
    source5: "Planos e preços da Adobe",
  },
} satisfies PluralLocaleMessages;

export default ptBR;
