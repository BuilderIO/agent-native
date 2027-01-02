import type { ToolkitAgentChatTranslation } from "../types.js";

const messages: ToolkitAgentChatTranslation = {
  "settingsOrg.inviteAdminExplanation":
    "Somente administradores podem convidar outras pessoas. Peça ajuda ao seu administrador para convidá-las ou peça que ele também torne você administrador.",
  "settingsOrg.onlyAdminsCanInvite":
    "Somente administradores podem convidar membros",
  "settingsOrg.invitationPolicyInvalid":
    "A configuração de convites salva é inválida, então só administradores podem convidar. Escolha uma opção para repará-la.",
  "settingsApiKeys.approvedOrigins": "Origens aprovadas",
  "settingsApiKeys.originsHint":
    "Uma origem HTTPS exata por linha. Vazio bloqueia o encaminhamento. HTTP local é permitido.",
  "settingsApiKeys.invalidOrigins":
    "Informe origens HTTPS exatas, uma por linha.",
  "settingsApiKeys.editOrigins": "Editar origens",
  "settingsApiKeys.originsSaved": "Origens salvas",
  "settingsApiKeys.originsCount_one": "{{count}} origem aprovada",
  "settingsApiKeys.originsCount_many": "{{count}} origens aprovadas",
  "settingsApiKeys.originsCount_other": "{{count}} origens aprovadas",
  "settingsApiKeys.noApprovedOrigins": "Nenhuma origem aprovada",
  "extensions.cancel": "Cancelar",
  "extensions.context": "Contexto",
  "extensions.confirmAgentMessage": "Enviar a mensagem da extensão ao agente?",
  "extensions.sendToAgent": "Enviar ao agente",
  "auth.logOutFailed": "Não foi possível sair",
  "block.renderUnavailable": "Este bloco está temporariamente indisponível.",
  "block.loading": "Carregando bloco.",
  "composer.contextUrlLabel": "Endereço URL",
  "composer.contextInvalidUrl": "Insira uma URL HTTP ou HTTPS válida.",
  "composer.contextAttach": "Anexar",
  "composer.menu.search": "Pesquisar…",
  "composer.contextPrevious": "Anterior",
  "composer.contextNext": "Próximo",
  "composer.contextLoadFailed": "Não foi possível carregar o contexto.",
  "composer.contextLinkRequired": "Insira um link.",
  "composer.submitFailed": "Não foi possível enviar. Tente novamente.",
  "composer.buildingDesignChanges": "Criando alterações de design",
  "composer.cancelSend": "Cancelar",
  "composer.attachmentsRemainAfterSubmit":
    "A mensagem foi enviada, mas ainda há anexos. Remova-os antes de enviar novamente.",
  "composer.addContext": "Adicionar contexto",
  "composer.contextActionFailed": "Não foi possível adicionar o contexto.",
  "composer.contextBack": "Voltar",
  "composer.searchContext": "Buscar contexto…",
  "composer.noContextResults": "Nenhum contexto correspondente.",
  "composer.contextPending": "Contexto pendente",
  "composer.contextError": "Falha no contexto",
  "composer.retryContext": "Tentar novamente o contexto {{name}}",
  "composer.contextLimitExceeded":
    "O contexto é grande demais. Remova um item ou anexe uma seleção menor.",
  "activity.reasoning": "Raciocínio",
  "activity.bucketThinking": "Raciocínio",
  "activity.bucketResearch": "Pesquisa",
  "activity.bucketActions": "Ações",
  "activity.bucketOther": "Outros",
  "activity.groupLabel": "Atividade do agente",
  "activity.agents": "Colaboração entre agentes",
  "activity.tasks": "Tarefas dos agentes",
  "activity.tasksProgress": "{{completed}} de {{total}} concluídas",
  "agent.started": "começou a trabalhar",
  "agent.resumed": "retomou o trabalho",
  "agent.messaged": "enviou uma mensagem",
  "agent.delegated": "delegou trabalho",
  "agent.working": "trabalhando",
  "agent.workedFor": "trabalhou por {{duration}}",
  "agent.paused": "pausou o trabalho",
  "agent.queued": "na fila",
  "agent.completed": "concluiu",
  "agent.failed": "precisa de atenção",
  "agent.failureReason.failed": "Não foi concluído",
  "agent.failureReason.setup": "Requer configuração",
  "agent.failureReason.auth": "Acesso recusado",
  "agent.failureReason.timeout": "Demorou demais",
  "agent.failureReason.budget": "Tempo esgotado",
  "agent.failureReason.response": "Sem resultado útil",
  "agent.closed": "encerrou",
  "approvals.noApprovals": "Sem aprovações",
  "approvals.noApprovalsDescription":
    "Executar ações sem perguntar, no chat deste app e para agentes que você conecta de fora. Ações bloqueadas continuam perguntando, e agentes externos continuam passando pela página de revisão quando uma ação exige.",
  "approvals.actionsTitle": "Ações que podem perguntar",
  "approvals.actionsDescription":
    "Escolha quais ações perguntam antes de rodar no chat deste app. Agentes que você conecta de fora, como o Claude Code, continuam perguntando, a menos que “Sem aprovações” esteja ativado.",
  "approvals.ask": "Perguntar",
  "approvals.dontAsk": "Não perguntar",
  "approvals.someCalls": "Pergunta em algumas chamadas",
  "approvals.locked": "Bloqueada",
  "approvals.lockedReason":
    "O app não deixa você desativar isso. Ele pergunta sempre que esta ação precisa de aprovação.",
  "approvals.coveredByNoApprovals":
    "Não pergunta enquanto “Sem aprovações” estiver ativado.",
  "approvals.saveError": "Não foi possível salvar esta escolha. Tente de novo.",
  "approvals.loadError": "Não foi possível carregar as ações.",
  "approvals.retry": "Tentar de novo",
  "approvals.empty": "Nenhuma ação deste app pede aprovação.",
  "approvals.askLabel": "Perguntar antes de executar {{action}}",
  "approval.alwaysAllow": "Sempre permitir",
  "approval.alwaysAllowHint": "Aprovar e sempre permitir este comando exato",
  "approval.alwaysAllowAction": "Sempre permitir esta ação",
  "approval.alwaysAllowActionHint": "Aprovar e sempre permitir esta ação",
  "approval.approve": "Aprovar",
  "approval.approved": "Aprovado. Executando {{tool}} novamente...",
  "approval.denied": "Negado. {{tool}} não foi executado.",
  "approval.deny": "Negar",
  "approval.action": "a ação solicitada",
  "approval.moreOptions": "Mais opções de aprovação",
  "approval.question": "Aprovar a execução de {{tool}}?",
  "approval.releaseSummary": "Publicar {{release}} em {{environment}}",
  "approval.releaseSummaryWithoutEnvironment": "Publicar {{release}}",
  "approval.edit": "Editar",
  "approval.editPrompt":
    "Pergunte como quero alterar esta ação antes de tentar novamente.",
  "approval.pending": "Requer aprovação",
  "approval.submit": "Enviar",
  "approval.other": "Outro",
  "approval.otherPlaceholder": "Digite sua resposta",
  "auth.expiredDescription":
    "Sua sessão pode ter expirado. Saia e entre novamente para restabelecer a conexão.",
  "auth.expiredTitle": "Sessão expirada",
  "auth.logIn": "Entrar",
  "auth.logOut": "Sair",
  "auth.refreshChat": "Atualizar chat",
  "auth.refreshDescription":
    "Você está conectado, mas a conexão deste chat precisa ser restabelecida.",
  "auth.refreshTitle": "A sessão do chat precisa ser atualizada",
  "auth.requiredDescription": "Você precisa entrar para usar o agente.",
  "auth.requiredTitle": "Autenticação obrigatória",
  "commands.available": "Comandos disponíveis",
  "commands.clear": "Iniciar um novo chat (mantém o chat atual no histórico)",
  "commands.closeHelp": "Fechar ajuda",
  "commands.help": "Mostrar esta lista de comandos",
  "commands.history": "Ver todos os chats",
  "commands.mention": "Mencionar arquivos, agentes ou recursos",
  "commands.new": "O mesmo que /clear",
  "observability.promoteMustContain": "A resposta deve conter…",
  "observability.promoteMustContainOptional":
    "Texto opcional a verificar na resposta…",
  "observability.promoteMustContainLabel":
    "Texto a verificar na resposta da avaliação promovida",
  "observability.promoteReviewedPromptLabel":
    "Prompt revisado manualmente (nunca copiado da produção)",
  "observability.promoteNeedsContains":
    "Esta execução não tem nenhuma chamada de ferramenta bem-sucedida. Insira o texto que a resposta deve conter antes de promover.",
  "observability.viewDetails": "Ver detalhes",
  "observability.hideDetails": "Ocultar detalhes",
  "observability.input": "Entrada",
  "observability.output": "Saída",
  "observability.error": "Erro",
  "observability.metadata": "Metadados",
  "observability.notCaptured": "Não capturado",
  "observability.openFullConversation": "Abrir conversa completa",
  "observability.learnAboutTab": "Saiba mais sobre esta guia",
  "observability.summarizeWithAgent": "Resumir com o agente",
  "observability.regenerateSummary": "Gerar resumo novamente",
  "observability.summarizeWithAgentHelp":
    "Peça ao agente para ler esta conversa, resumir a solicitação e o resultado e vincular somente artefatos verificados.",
  "observability.regenerateSummaryHelp":
    "Peça ao agente para atualizar este resumo com base na conversa mais recente e em artefatos verificados.",
  "observability.summarySending": "Enviando solicitação ao agente…",
  "observability.summaryQueued":
    "Solicitação na fila. O resumo aparecerá aqui depois que o agente o salvar.",
  "observability.summaryFailed":
    "Não foi possível enviar a solicitação. Tente novamente.",
  "observability.summaryExpired":
    "Ainda não apareceu um resumo. Você pode tentar novamente, mas o agente ainda pode estar trabalhando.",
  "onboarding.back": "Voltar",
  "onboarding.authSocialSignInLabel": "Configurar o login social no host",
  "onboarding.authSocialSignInDescription":
    "Defina GOOGLE_SIGN_IN_CLIENT_ID e GOOGLE_SIGN_IN_CLIENT_SECRET, ou GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET, para o login com Google. Defina GITHUB_CLIENT_ID e GITHUB_CLIENT_SECRET para o login com GitHub.",
  "onboarding.chooseRole": "Escolha sua função",
  "onboarding.customizeRole": "Vamos personalizar isso para você.",
  "onboarding.roleQuestion": "O que melhor descreve sua função?",
  "onboarding.roleHelperText": "Isso nos ajuda a personalizar sua experiência",
  "onboarding.roleProduct": "Gerente de produto",
  "onboarding.roleDesign": "Designer",
  "onboarding.roleDeveloper": "Desenvolvimento",
  "onboarding.roleMarketing": "Marketing",
  "onboarding.roleSales": "Vendas",
  "onboarding.roleOps": "Operações",
  "onboarding.roleCreator": "Criador de conteúdo",
  "onboarding.roleStudent": "Estudante",
  "onboarding.roleEducator": "Educador",
  "onboarding.roleIndividual": "Individual",
  "onboarding.roleOther": "Outro",
  "onboarding.roleOtherInputLabel": "Descreva sua função",
  "onboarding.skipForNow": "Pular por enquanto",
  "onboarding.builderProvisionFailedDetail":
    "Não foi possível criar sua conta do Builder.io. Tente novamente ou entre com uma conta existente.",
  "onboarding.saveRoleError": "Não foi possível salvar sua função.",
  "onboarding.builderCreateAccount": "Usar o Builder.io",
  "onboarding.builderSignInWithAccount": "Entrar com uma conta do Builder.io",
  "onboarding.builderActivateDescription":
    "Crie ou reutilize sua conta do Builder.io e ative os créditos gratuitos com um clique.",
  "onboarding.builderActiveCredits":
    "Incluído nos créditos gratuitos ativos do Builder.io",
  "onboarding.builderCredits": "Incluído nos créditos gratuitos do Builder.io",
  "onboarding.builderIncludedFreeWithAccount":
    "Incluído gratuitamente em uma conta do Builder.io",
  "onboarding.builderMonthlyCredits":
    "15 créditos gratuitos por dia, até 60 por mês",
  "onboarding.builderIncludedFree": "Incluído grátis",
  "onboarding.builderMoreServices": "+ {{count}} serviços adicionais",
  "onboarding.builderLlmCredits": "Créditos para LLM",
  "onboarding.builderLlmCreditsAndMoreServices":
    "Créditos para LLM + {{count}} serviços adicionais",
  "onboarding.builderAccountCreated": "Conta Builder.io criada e conectada.",
  "onboarding.builderIncludedServices": "Serviços incluídos",
  "onboarding.builderActivateTitle": "Ativar créditos gratuitos",
  "onboarding.builderAccountExistsTitle": "Você já tem uma conta do Builder.io",
  "onboarding.builderAccountExistsDescription":
    "Faça login para usar sua conta.",
  "onboarding.builderActivationChecking":
    "Verificando se a criação de uma nova conta está disponível.",
  "onboarding.builderActivationUnavailable":
    "Crie uma conta ou faça login para se conectar ao Builder.io.",
  "onboarding.builderActivationUnavailableInMode":
    "Crie uma conta ou faça login para se conectar ao Builder.io.",
  "onboarding.builderActivationCheckFailed":
    "Não foi possível verificar se este app pode criar novas contas.",

  "onboarding.builderActivationDescription":
    "Crie uma nova conta para ativar créditos grátis ou continue com uma conta existente.",
  "onboarding.builderOrgActivationDescription":
    "Criaremos sua conta do Builder.io com um clique para que sua organização possa usá-la.",
  "onboarding.builderCreateAndActivate": "Criar e ativar",
  "onboarding.builderConsentPrefix":
    "Ao criar uma conta Builder.io, você concorda com nossos",
  "onboarding.builderTerms": "Termos de Serviço",
  "onboarding.builderPrivacy": "Política de Privacidade",
  "onboarding.builderConsentAnd": "e",
  "onboarding.builderExistingAccount": "Tenho uma conta Builder.io",
  "onboarding.creditsTitle":
    "Experimente com 15 créditos gratuitos por dia, até 60 por mês",
  "onboarding.creditsTitleClips":
    "Experimente com armazenamento de vídeo grátis e 15 créditos por dia, até 60 por mês",
  "onboarding.creditsActivate": "Ativar créditos gratuitos",
  "onboarding.creditsFinePrint":
    "Isto criará uma conta Builder.io gratuita. Ao continuar, você concorda com nossos",
  "onboarding.creditsMoreInfo": "Mais informações",
  "onboarding.creditsSubtitle":
    "Ganhe créditos gratuitos para LLMs, Jev, armazenamento e muito mais para este app em um clique com a Builder.io.",
  "onboarding.creditsLearnMore": "Saiba mais",
  "onboarding.creditsSkip": "Pular",
  "onboarding.creditsSkipConfirmTitle": "Tem certeza?",
  "onboarding.creditsSkipConfirmBody":
    "Apps Agent-Native precisam de um LLM conectado para usar a maioria dos recursos. A maioria das funcionalidades não funciona sem um.",
  "onboarding.creditsSkipGoBack": "Voltar",
  "onboarding.creditsSkipAnyway": "Pular mesmo assim",
  "onboarding.creditsUseCustomKeys": "Usar chaves personalizadas",
  "onboarding.creditsUseOwnApiKeys": "Usar minhas próprias chaves de API",
  "onboarding.creditsAboutLabel": "Sobre os créditos gratuitos",
  "onboarding.creditsActivating": "Ativando créditos gratuitos",
  "onboarding.creditsActivatingTooltip":
    "A Builder oferece créditos gratuitos para LLMs, Jev, armazenamento e muito mais, para você usar os recursos de IA deste app sem suas próprias chaves.",
  "onboarding.builderConnect": "Conectar Builder.io",
  "onboarding.builderActivating":
    "Ativando os créditos gratuitos do Builder.io",
  "onboarding.builderConnecting":
    "Configurando os créditos gratuitos do Builder.io",
  "onboarding.builderProvisioningDescription":
    "Criando sua conta do Builder.io e ativando os créditos grátis.",
  "onboarding.builderCancelPending": "Verificando o status da conexão…",
  "onboarding.builderConnectionDescription":
    "Conclua a conexão com um clique na nova janela.",
  "onboarding.builderReadyWithCodeChanges":
    "Os créditos de IA e as alterações de código na nuvem estão prontos para uso.",
  "onboarding.builderReadyCreditsOnly":
    "Os créditos de IA estão prontos para uso. As edições de código na nuvem exigem um projeto Builder nas configurações do agente em segundo plano.",
  "onboarding.openBackgroundAgentSettings":
    "Abrir configurações do agente em segundo plano",
  "onboarding.capability.llm.keySummary": "Conecte seu próprio modelo de IA",
  "onboarding.capability.fileStorage.keySummary":
    "Upload e armazenamento de arquivos",
  "onboarding.capability.llm.why":
    "O agente usa um modelo de linguagem para entender solicitações e gerar respostas.",
  "onboarding.capability.fileStorage.why":
    "Armazena imagens e arquivos enviados para que o agente possa reutilizá-los na conversa.",
  "onboarding.fileStorage.title":
    "Conecte o armazenamento para enviar arquivos",
  "onboarding.fileStorage.statusUnavailable":
    "Não foi possível verificar o armazenamento",
  "onboarding.fileStorage.description":
    "Use o Builder.io (gratuito) ou configure seu próprio armazenamento de objetos compatível com S3.",
  "onboarding.fileStorage.reconnectBuilder": "Usar Builder.io",
  "onboarding.fileStorage.custom": "Usar chaves personalizadas",
  "onboarding.fileStorage.setUp": "Configurar armazenamento",
  "onboarding.fileStorage.customDescription":
    "Configure um bucket compatível com S3 com uma URL pública estável.",
  "onboarding.capability.voiceInput.label": "Entrada de voz",
  "onboarding.capability.voiceInput.keySummary": "Entrada de voz",
  "onboarding.capability.voiceInput.why":
    "A entrada de voz transforma solicitações faladas em texto; digitar sempre funciona.",
  "onboarding.capability.embeddings.label": "Vetores semânticos",
  "onboarding.capability.embeddings.keySummary": "Vetores semânticos",
  "onboarding.capability.embeddings.why":
    "Vetores semânticos melhoram a busca semântica. A busca por palavras-chave continua funcionando sem eles.",
  "onboarding.capability.webSearch.label": "Pesquisa na Web",
  "onboarding.capability.webSearch.keySummary": "Pesquisa na Web",
  "onboarding.capability.webSearch.why":
    "Pesquise em fontes públicas atuais na Web. A pesquisa gerenciada pelo Builder usa os créditos de IA incluídos, sem exigir uma chave de pesquisa separada.",
  "onboarding.capability.systemOne.why":
    "Jev é um modelo de decisão opcional que ajuda a escolher ferramentas e habilidades relevantes antes da primeira solicitação de modelo do agente.",
  "onboarding.capability.assetsImageGeneration.label": "Geração de imagens",
  "onboarding.capability.assetsImageGeneration.keySummary":
    "Créditos Builder ou chave de provedor de imagens",
  "onboarding.capability.assetsImageGeneration.why":
    "A geração de imagens é o fluxo principal para criar assets alinhados à marca.",
  "onboarding.capability.assetsVideoGeneration.label": "Geração de vídeo",
  "onboarding.capability.assetsVideoGeneration.keySummary":
    "Chave de API do Gemini",
  "onboarding.capability.assetsVideoGeneration.why":
    "A geração de vídeo é opcional; o fluxo principal do Assets é a geração de imagens.",
  "onboarding.capability.clipsObjectStorage.label": "Armazenamento de objetos",
  "onboarding.capability.clipsObjectStorage.keySummary":
    "Armazenamento Builder ou bucket compatível com S3",
  "onboarding.capability.clipsObjectStorage.why":
    "Você pode gravar, pré-visualizar e baixar Clips sem armazenamento. Conecte um armazenamento de objetos durável para acessar e compartilhar as gravações em vários dispositivos.",
  "onboarding.capability.clipsTranscription.keySummary":
    "Chave de provedor de conversão de fala em texto",
  "onboarding.capability.about": "Sobre {{label}}",
  "onboarding.capability.why": "Por que {{label}} é necessário",
  "onboarding.openAiKeySettings": "Abrir configurações de chaves de IA",
  "aboutAgentNative.title": "Sobre o Agent-Native",
  "aboutAgentNative.version": "Versão",
  "aboutAgentNative.environment": "Ambiente",
  "aboutAgentNative.build": "Build",
  "aboutAgentNative.copyDiagnostics": "Copiar diagnósticos",
  "aboutAgentNative.unknown": "Desconhecida",
  "common.agent": "Agente",
  "common.you": "Você",
  "agentPanel.mode": "Modo",
  "agentPanel.hostChatFailed":
    "Não foi possível enviar para o chat. Tente novamente.",
  "agentPanel.hostChatDraft":
    "Este chat não aceita rascunhos. Digite sua solicitação no chat.",
  "agentPanel.hostChatAttachments": "Este chat não pode receber estes anexos.",
  "agentPanel.hostChatTextOnly":
    "Somente o texto foi enviado. Este chat não pode receber anexos.",
  "agentPanel.uiMode": "Interface",
  "agentPanel.keyScope": "Escopo da chave",
  "agentPanel.personalKeyScope": "Pessoal",
  "agentPanel.organizationKeyScope": "Organização",
  "agentPanel.personalKeyInEffect": "Sua chave pessoal está em uso.",
  "agentPanel.organizationKeyInEffect": "A chave da organização está em uso.",
  "agentPanel.sharedKeyInEffect": "Uma chave compartilhada está em uso.",
  "agentPanel.useOrganizationKey": "Usar chave da organização",
  "agentPanel.keyStatusUnavailable":
    "Não foi possível consultar o status da chave.",
  "agentPanel.saveScopeRoleUnavailable":
    "Não foi possível carregar sua função na organização, então ainda não é possível salvar chaves.",
  "agentPanel.chatgptSubscriptionPopupBlocked":
    "Permita pop-ups para este site e tente novamente.",
  "agentPanel.chatgptSubscriptionTitle": "Assinatura do ChatGPT",
  "agentPanel.chatgptSubscriptionDescription":
    "Acesso experimental ao Codex por meio da sua assinatura do ChatGPT.",
  "agentPanel.chatgptSubscriptionInUse": "Em uso",
  "agentPanel.chatgptSubscriptionConnected": "Conectado",
  "agentPanel.chatgptSubscriptionConnecting": "Conectando…",
  "agentPanel.chatgptSubscriptionReconnect": "Reconectar",
  "agentPanel.chatgptSubscriptionConnect": "Conectar ao ChatGPT",
  "agentPanel.chatgptSubscriptionUse": "Usar no chat",
  "agentPanel.chatgptSubscriptionDisconnect": "Desconectar",
  "agentHostNudge.sidebarTitle": "Usar o chat do {{agent}}",
  "agentHostNudge.sidebarDescription":
    "Você já está conversando com {{agent}}. Peça para ele trabalhar diretamente com este app.",
  "agentHostNudge.promptTitle": "Perguntar ao {{agent}} em vez disso",
  "agentHostNudge.promptDescription":
    "Você pode pedir ao {{agent}} para criar ou alterar isto aqui.",
  "agentHostNudge.useThisChat": "Usar este chat",
  "agentHostNudge.useThisPrompt": "Usar este prompt",
  "common.cancel": "Cancelar",
  "common.collapse": "Recolher",
  "common.connect": "Conectar",
  "common.continue": "Continuar",
  "common.copied": "Copiado",
  "common.copy": "Copiar",
  "common.details": "Detalhes",
  "common.dismiss": "Dispensar",
  "common.dismissError": "Dispensar erro",
  "common.expand": "Expandir",
  "common.loading": "Carregando...",
  "common.no": "Não",
  "common.retry": "Tentar novamente",
  "common.chunkLoadFailed": "Não foi possível carregar. Tente novamente.",
  "personalization.tab": "Personalização",
  "personalization.customInstructions": "Instruções personalizadas",
  "personalization.customInstructionsHelp":
    "Salvas no seu AGENTS.md pessoal e aplicadas em todas as conversas.",
  "personalization.customInstructionsPlaceholder":
    "Descreva como você quer que o agente trabalhe com você.",
  "personalization.memoryInstructions": "Preferências de memória",
  "personalization.memoryInstructionsHelp":
    "Diga ao agente o que lembrar e o que deixar de lado.",
  "personalization.memoryInstructionsPlaceholder":
    "Por exemplo: lembrar contatos importantes; ignorar tarefas pontuais.",
  "personalization.saved": "Salvo",
  "common.save": "Salvar",
  "agents.hostedAgent": "Agente hospedado",
  "agents.provider": "Provedor",
  "agents.providerA2A": "Agente A2A (Foundry, Gemini ou personalizado)",
  "agents.providerAnthropic": "Agentes gerenciados da Anthropic",
  "agents.agentId": "ID do agente",
  "agents.agentIdPlaceholder": "agent_...",
  "agents.environmentId": "ID do ambiente",
  "agents.environmentIdPlaceholder": "env_...",
  "agents.apiBaseUrl": "URL base da API (opcional)",
  "agents.apiBaseUrlPlaceholder": "https://api.anthropic.com",
  "agents.managedAgentIncomplete":
    "Preencha os campos do Anthropic Managed Agents.",
  "agents.managedAgentCheck":
    "A conexão é verificada quando você delega pelo chat.",
  "agents.managedAgentSaved":
    "Anthropic Managed Agent salvo. Delegue para ele pelo chat.",
  "agents.cardUrl": "URL do cartão do agente",
  "agents.cardUrlPlaceholder": "https://host.example/agent-card.json",
  "agents.authType": "Autenticação",
  "agents.authNone": "Sem autenticação",
  "agents.authBearer": "Token Bearer",
  "agents.authClientCredentials": "Credenciais de cliente OAuth",
  "agents.chooseCredential": "Escolher credencial",
  "agents.vault": "Cofre",
  "agents.tokenUrl": "URL do token",
  "agents.clientId": "ID do cliente",
  "agents.scope": "Escopo",
  "agents.authIncomplete":
    "Preencha os campos de autenticação do agente hospedado.",
  "agents.invalidUrl":
    "As URLs do agente devem usar HTTPS, exceto URLs de desenvolvimento localhost ou loopback.",
  "agents.statusReachable": "Acessível",
  "agents.statusAuthRejected": "Autenticação rejeitada",
  "agents.statusNoJsonRpc": "Sem JSON-RPC",
  "agents.directoryTab": "Diretório de agentes",
  "agents.directoryPageHint":
    "Encontre um backend de agente e conecte-o ao seu workspace.",
  "agents.directorySearch": "Pesquisar provedores",
  "agents.directoryProviders": "Provedores",
  "agents.directoryManual": "Adicionar por URL",
  "agents.directoryA2A": "A2A",
  "agents.directoryManaged": "API gerenciada",
  "agents.directoryFoundry": "Microsoft Foundry",
  "agents.directoryFoundryHint": "Conecte um agente do Foundry via A2A.",
  "agents.directoryGemini": "Gemini Enterprise",
  "agents.directoryGeminiHint":
    "Conecte um agente do Gemini Enterprise via A2A.",
  "agents.directoryAnthropic": "Agentes gerenciados da Anthropic",
  "agents.directoryAnthropicHint": "Conecte sessões e aprovações da Anthropic.",
  "agents.directoryNoMatches": "Nenhum provedor corresponde à sua pesquisa.",
  "agents.directoryRegistry": "Registro global de A2A",
  "agents.directoryRegistryHint":
    "Explore Agent Cards públicas e verifique-as antes de conectar.",
  "agents.directoryBrowse": "Explorar registro",
  "agents.formName": "Nome",
  "agents.formUrl": "URL",
  "agents.formUrlPlaceholder": "URL (ex.: http://localhost:8085)",
  "agents.formDescription": "Descrição",
  "agents.formDescriptionPlaceholder": "Descrição (opcional)",
  "agents.formCheck": "Verificar",
  "agents.formAdd": "Adicionar",
  "agents.formAdding": "Adicionando",
  "agents.formAddAnyway": "Adicionar mesmo assim",
  "agents.formRemove": "Remover",
  "agents.formSaveFailed": "Não foi possível salvar o agente.",
  "agents.formAddFailed": "Não foi possível adicionar o agente.",
  "agents.checkFailed": "Falha na verificação",
  "agents.checkFailedStatus": "Falha na verificação ({{status}})",
  "agents.checkNotReachable": "Inacessível",
  "agents.checkLive": "Ativo · {{scheme}}",
  "agents.checkNoAuthScheme": "nenhum esquema de autenticação anunciado",
  "agents.checkTokenRejected":
    "o par rejeitou nosso token, então as chamadas retornarão 401 em produção",
  "agents.checkTokenUnverified": "não foi possível verificar nosso token",
  "agents.checkTokenUnverifiedReason":
    "não foi possível verificar nosso token ({{reason}})",
  "agents.checkTokenWorks": "nosso token funciona",
  "agents.checkReadsRequireAuth": "leituras exigem autenticação",
  "agents.checkPublicSkills": "habilidades públicas: {{count}}",
  "agents.unreachableHint":
    "Talvez o app ainda não esteja em execução. Você ainda pode adicioná-lo.",
  "agents.addedOneWay":
    "{{name}} foi adicionado só do seu lado. O registro é unidirecional, então {{name}} só vai conhecer este app quando você adicioná-lo lá também.",
  "agents.openPeerSettings": "Abrir as configurações de {{name}}",
  "agents.syncSecret": "Sincronizar segredo com os apps",
  "agents.noSharedSecret": "Nenhum segredo compartilhado definido ainda.",
  "agents.noSharedSecretLink": "Defina um primeiro na página Equipe.",
  "agents.askOwnerSyncSecret":
    "Peça ao proprietário do workspace para sincronizar o segredo compartilhado.",
  "common.saveFailed": "Falha ao salvar",
  "common.saveFailedStatus": "Falha ao salvar ({{status}})",
  "common.saving": "Salvando...",
  "common.settings": "Configurações",
  "common.waiting": "Aguardando...",
  "common.yes": "Sim",
  "composer.attachmentError": "Não foi possível processar o anexo.",
  "composer.dropToAttach": "Solte para anexar",
  "composer.droppedFileError":
    "Não foi possível adicionar o arquivo solto. Tente outro formato.",
  "composer.openDesktop": "Abra o aplicativo para desktop para usar este chat.",
  "composer.removeAttachment": "Remover {{name}}",
  "composer.attachmentReadFailed": "Não foi possível ler este arquivo",
  "composer.attachmentTooLarge": "O arquivo tem mais de 8 MB",
  "composer.attachmentNotUtf8": "O arquivo não é texto UTF-8",
  "composer.scrollToBottom": "Rolar até o final",
  "composer.skipToMessageBox": "Ir para o campo de mensagem",
  "composer.suggestedPrompts": "Prompts sugeridos",
  "composer.stopResponse": "Parar resposta",
  "composer.subAgentReadOnly":
    "Envie mensagens ao chat do orquestrador — este subagente é executado automaticamente",
  "empty.loadingChat": "Carregando chat...",
  "empty.prompt": "Como posso ajudar?",
  "error.afterDuration": "{{headline}} após {{duration}}",
  "error.chatgptPlanUsageLimit":
    "O limite de uso do seu plano do ChatGPT foi atingido.",
  "error.chatgptPlanUsageUnavailable":
    "A OpenAI não conseguiu verificar o limite de uso deste plano do ChatGPT. Confira seu uso do ChatGPT ou tente outro modelo.",
  "error.failed": "A execução do agente falhou antes de ser concluída.",
  "error.render": "Não foi possível exibir este conteúdo.",
  "error.stopped": "O agente parou antes de concluir",
  "header.switchToCli": "Mudar para a CLI",
  "history.active": "Ativo",
  "history.empty": "Nenhum chat ainda",
  "history.loadOlder": "Carregar chats anteriores",
  "history.noMatches": "Nenhum chat correspondente",
  "history.open": "Abrir",
  "history.pinned": "Fixado",
  "history.search": "Pesquisar chats...",
  "history.searching": "Pesquisando...",
  "history.untitledChat": "Chat",
  "history.yesterday": "Ontem",
  "history.today": "Hoje",
  "commandMenu.systemGroup": "Aplicativo",
  "share.alreadyInvited": "Já convidado",
  "share.notInvitedToPage": "Não convidado para a página",
  "history.mine": "Meus chats",
  "history.sharedWithYou": "Compartilhados com você",
  "history.showAll": "Mostrar tudo",
  "history.showLess": "Mostrar menos",
  "history.loadMore": "Ver mais",
  "history.loadingMore": "Carregando...",
  "history.retry": "Tentar novamente",
  "history.loadFailed": "Não foi possível carregar os chats",
  "history.loadMoreFailed": "Não foi possível carregar mais chats",
  "history.emptyMine": "Nenhum chat ainda",
  "history.emptyShared": "Nenhum chat foi compartilhado com você",
  "history.ownedBy": "Proprietário: {{name}}",
  "history.accessDirect": "Compartilhados com você",
  "history.accessOrganization": "Compartilhado com sua organização",
  "history.copyLink": "Copiar link",
  "history.linkCopied": "Link copiado",
  "history.copyLinkFailed": "Não foi possível copiar o link",
  "history.onlyYou": "Só você",
  "history.hide": "Ocultar da minha lista",
  "history.hidden": "Oculto da sua lista",
  "history.undo": "Desfazer",
  "history.hideFailed": "Não foi possível ocultar o chat",
  "history.unhideFailed": "Não foi possível restaurar o chat",
  "integrations.availableSection": "Integrações disponíveis",
  "integrations.connectedSection": "Conectado",
  "integrations.goToApiKeys": "Ir para chaves de API",
  "integrations.goToIntegrations": "Ir para integrações",
  "integrations.lookingForApiKeys": "Procurando uma chave de API em vez disso?",
  "integrations.lookingForProviders": "Procurando provedores OAuth ou MCP?",
  "integrations.manage": "Gerenciar",
  "integrations.recommended": "Recomendado",
  "integrations.subtitle": "Conecte as ferramentas que seu agente pode usar.",
  "mcpIntegrations.menuLabel": "Integrações",
  "mcpApps.optionalPeerRequired":
    "Este app MCP requer o pacote {{packageName}}. Instale-o com {{installCommand}}.",
  "mcpIntegrations.menuDescription":
    "Conectar ferramentas e serviços ao agente",
  "mcpIntegrations.title": "Conectar integrações",
  "mcpIntegrations.description":
    "Explore {{count}} integrações de agente ou adicione uma personalizada.",
  "mcpIntegrations.searchPlaceholder": "Pesquisar integrações",
  "mcpIntegrations.addYourOwn": "Adicionar a sua",
  "mcpIntegrations.noMatches":
    "Nenhuma integração corresponde a essa pesquisa.",
  "mcpIntegrations.connected": "Conectado",
  "mcpIntegrations.connectionError": "Erro de conexão",
  "mcpIntegrations.connectionErrorReason": "Motivo: {{reason}}",
  "mcpIntegrations.reconnect": "Reconectar",
  "mcpIntegrations.reconnecting": "Reconectando…",
  "mcpIntegrations.reconnectFailed": "Falha ao reconectar: {{error}}",
  "mcpIntegrations.configure": "Configurar",
  "mcpIntegrations.connect": "Conectar",
  "mcpIntegrations.connectWithOAuth": "Conectar",
  "mcpIntegrations.connecting": "Conectando…",
  "mcpIntegrations.useApiToken": "Usar token de API",
  "mcpIntegrations.customOAuthDefault": "Entrar com OAuth",
  "mcpIntegrations.customHeadersMode": "Usar uma chave de API",
  "mcpIntegrations.useApiKeyInstead": "Usar uma chave de API em vez disso",
  "mcpIntegrations.useOAuthInstead": "Usar OAuth em vez disso",
  "mcpIntegrations.connectSuggestion": "Conecte o {{name}} para usá-lo no chat",
  "mcpIntegrations.connectSuggestionWithApiToken":
    "Conecte o {{name}} com um token de API para usá-lo no chat",
  "mcpIntegrations.dismissSuggestion": "Dispensar sugestão de integração",
  "mcpIntegrations.backToIntegrations": "Voltar para integrações",
  "mcpIntegrations.customTitle": "Adicionar integração de agente personalizada",
  "mcpIntegrations.configureTitle": "Configurar {{name}}",
  "mcpIntegrations.presetNoAuthDescription":
    "Os valores predefinidos já estão preenchidos. Teste o endpoint ou conecte-o agora.",
  "mcpIntegrations.presetAuthDescription":
    "Os valores predefinidos já estão preenchidos. Adicione os detalhes de autorização necessários antes de conectar.",
  "mcpIntegrations.customDescription":
    "Cole um endpoint Streamable HTTP ou SSE e cabeçalhos opcionais.",
  "mcpIntegrations.oauthNotice":
    "Este provedor geralmente exige uma configuração OAuth. Siga a documentação do provedor ou adicione um cabeçalho Authorization se o seu endpoint aceitar acesso baseado em token.",
  "mcpIntegrations.providerSetupRequired":
    "Configuração do provedor necessária",
  "mcpIntegrations.providerSetupDescription":
    "Primeiro, conclua a configuração necessária no {{name}}. Depois, volte aqui para conectar sua conta.",
  "mcpIntegrations.providerSetupFormDescription":
    "Conclua a configuração do provedor antes de conectar sua conta.",
  "mcpIntegrations.continueToConnect": "Conectar minha conta",
  "mcpIntegrations.setupTitle": "Conectar {{name}}",
  "mcpIntegrations.personal": "Pessoal",
  "mcpIntegrations.personalConnection": "Conexão pessoal",
  "mcpIntegrations.organization": "Organização",
  "mcpIntegrations.scopeQuestion": "Quem deve poder usar esta conexão?",
  "mcpIntegrations.scopeChoiceTitle": "Quem deve usar isto?",
  "mcpIntegrations.scopeChoiceDescription":
    "Escolha onde esta conexão fica disponível.",
  "mcpIntegrations.connectForMe": "Conectar para mim",
  "mcpIntegrations.setUpForWorkspace": "Configurar para o espaço de trabalho",
  "mcpIntegrations.workspaceAdminRequired":
    "É necessário ser proprietário ou administrador do espaço de trabalho.",
  "mcpIntegrations.workspaceJoinRequired":
    "Primeiro, entre em um espaço de trabalho.",
  "mcpIntegrations.personalOnlyDescription":
    "Esta integração aceita apenas conexões pessoais.",
  "mcpIntegrations.workspaceOnlyDescription":
    "Esta integração se conecta uma única vez para todo o espaço de trabalho, então não pode ser conectada apenas à sua conta. Um proprietário ou administrador do espaço de trabalho pode configurá-la.",
  "mcpIntegrations.loadingScopeMetadata": "Carregando o escopo da conexão…",
  "mcpIntegrations.retry": "Tentar novamente",
  "mcpIntegrations.retrying": "Tentando novamente…",
  "mcpIntegrations.personalDescription": "Somente você pode usar esta conexão.",
  "mcpIntegrations.sharedWithWorkspace":
    "Compartilhada com o espaço de trabalho",
  "mcpIntegrations.organizationDescription":
    "Membros autorizados do espaço de trabalho podem usar esta conexão. As permissões do provedor continuam valendo.",
  "mcpIntegrations.serverNameRequired":
    "Insira um nome para a integração antes de conectar com OAuth.",
  "mcpIntegrations.serverName": "Nome da integração",
  "mcpIntegrations.url": "URL",
  "mcpIntegrations.fieldDescription": "Descrição",
  "mcpIntegrations.headers": "Cabeçalhos",
  "mcpIntegrations.serverNamePlaceholder": "Nome da integração",
  "mcpIntegrations.urlPlaceholder": "https://example.com/agent-integration",
  "mcpIntegrations.descriptionPlaceholder": "Descrição (opcional)",
  "mcpIntegrations.headersPlaceholder": "Authorization: Bearer <token>",
  "mcpIntegrations.openSetupDocs": "Abrir documentação de configuração",
  "mcpIntegrations.viewSetup": "Abrir guia de configuração",
  "mcpIntegrations.test": "Testar",
  "mcpIntegrations.testing": "Testando…",
  "mcpIntegrations.toolsAvailable_one": "{{count}} ferramenta disponível",
  "mcpIntegrations.toolsAvailable_many": "{{count}} ferramentas disponíveis",
  "mcpIntegrations.toolsAvailable_other": "{{count}} ferramentas disponíveis",
  "mcpIntegrations.failed": "Falhou",
  "mcpIntegrations.docsLabel": "Ver a documentação do {{name}}",
  "mcpIntegrations.catalog.context7.description":
    "Busque a documentação atual de bibliotecas nos chats com o agente.",
  "mcpIntegrations.catalog.context7.useCase":
    "Documentação, referência técnica, documentação de API, guias de frameworks",
  "mcpIntegrations.catalog.sentry.description":
    "Inspecione problemas, eventos e dados de depuração.",
  "mcpIntegrations.catalog.sentry.useCase":
    "Monitoramento de erros, depuração, desempenho, relatórios de falhas",
  "mcpIntegrations.catalog.fullstory.description":
    "Leia análises comportamentais e inspecione replays de sessão.",
  "mcpIntegrations.catalog.fullstory.useCase":
    "Análise de produto, replay de sessão, comportamento qualitativo, pesquisa com usuários",
  "mcpIntegrations.catalog.fullstory.setupNote":
    "O FullStory MCP está em beta e exige que um administrador da organização no FullStory ative os recursos do StoryAI e a opção Model Context Protocol.",
  "mcpIntegrations.catalog.amplitude.description":
    "Leia e trabalhe com a análise de produto do Amplitude.",
  "mcpIntegrations.catalog.amplitude.useCase":
    "Análise de produto, gráficos, dashboards, coortes, experimentos",
  "mcpIntegrations.catalog.amplitude.setupNote":
    "O Amplitude MCP usa OAuth via HTTP com streaming. O endpoint padrão é para residência de dados nos EUA. Use o endpoint da UE do Amplitude quando a conta exigir residência na UE.",
  "mcpIntegrations.catalog.sigma.description":
    "Pesquise, explore e analise workbooks e dashboards do Sigma.",
  "mcpIntegrations.catalog.sigma.useCase":
    "Análise de dados, dashboards, workbooks, exploração de dados, business intelligence",
  "mcpIntegrations.catalog.sigma.setupNote":
    "A URL do Sigma MCP é específica de cada organização. No Sigma, abra Profile > Integrations > Connect Sigma to AI tools, copie a URL e cole aqui. No momento, o Sigma MCP oferece pesquisa, exploração de metadados e análise. Esta conexão não permite criar nem importar dashboards ou workbooks.",
  "mcpIntegrations.catalog.notion.description":
    "Pesquise páginas e o conhecimento da equipe.",
  "mcpIntegrations.catalog.notion.useCase":
    "Documentação, gestão do conhecimento, notas, criação de conteúdo",
  "mcpIntegrations.catalog.notion.setupNote":
    "A integração do Notion usa OAuth do usuário. Espaços de trabalho Enterprise podem auditar o uso da integração e permitir ou bloquear clientes. Reconecte após mudanças na política do administrador.",
  "mcpIntegrations.catalog.granola.description":
    "Pesquise notas de reunião, transcrições e itens de ação.",
  "mcpIntegrations.catalog.granola.useCase":
    "Notas de reunião, gravações, transcrições, itens de ação, acompanhamentos",
  "mcpIntegrations.catalog.granola.setupNote":
    "A integração do Granola usa OAuth no navegador. Autorize a conta do Granola conectada e revise quais notas de reunião e transcrições o agente pode acessar.",
  "mcpIntegrations.catalog.gong.description":
    "Pesquise chamadas do Gong e gere insights sobre contas e negócios.",
  "mcpIntegrations.catalog.gong.useCase":
    "Chamadas de vendas, transcrições, insights de negócios, resumos de contas",
  "mcpIntegrations.catalog.gong.setupNote":
    "Um administrador técnico do Gong precisa criar uma integração MCP com autorização pessoal ou compartilhada. No registro Manual, salve o ID e o segredo do cliente gerados como segredos do espaço de trabalho `GONG_MCP_CLIENT_ID` e `GONG_MCP_CLIENT_SECRET`; o registro Automático não precisa de credenciais de cliente.",
  "mcpIntegrations.catalog.semgrep.description":
    "Analise o código em busca de problemas de segurança.",
  "mcpIntegrations.catalog.semgrep.useCase":
    "Verificação de segurança, detecção de vulnerabilidades, análise de código",
  "mcpIntegrations.catalog.linear.description": "Leia e crie issues do Linear.",
  "mcpIntegrations.catalog.linear.useCase":
    "Gestão de projetos, acompanhamento de issues, planejamento, relatórios de bugs",
  "mcpIntegrations.catalog.apollo.description":
    "Pesquise, enriqueça e gerencie dados de GTM do Apollo.",
  "mcpIntegrations.catalog.apollo.useCase":
    "Prospecção, enriquecimento, contatos, sequências, pesquisa de contas",
  "mcpIntegrations.catalog.apollo.setupNote":
    "O Apollo MCP usa OAuth do usuário e não exige uma chave de API do Apollo. As permissões do plano do Apollo, os créditos e as restrições de treinamento de modelos do provedor continuam valendo.",
  "mcpIntegrations.catalog.commonRoom.description":
    "Pesquise sinais de compradores, contatos e organizações.",
  "mcpIntegrations.catalog.commonRoom.useCase":
    "Inteligência sobre compradores, sinais de produto, intenção, enriquecimento de contatos",
  "mcpIntegrations.catalog.commonRoom.setupNote":
    "O Common Room MCP usa OAuth por usuário e respeita a função do usuário autorizado no espaço de trabalho. Um administrador pode precisar ativar a conexão MCP para a instância.",
  "mcpIntegrations.catalog.exa.description":
    "Pesquise na web e busque páginas com o Exa.",
  "mcpIntegrations.catalog.exa.useCase":
    "Pesquisa na web, pesquisa, busca de código, obtenção de páginas",
  "mcpIntegrations.catalog.exa.setupNote":
    "O endpoint MCP remoto do Exa permite uso básico gratuito sem chave. Adicione uma chave de API do Exa na configuração de cabeçalho do provedor quando precisar de limites maiores ou de ferramentas adicionais.",
  "mcpIntegrations.catalog.supabase.description":
    "Gerencie dados, autenticação e serviços de backend.",
  "mcpIntegrations.catalog.supabase.useCase":
    "Banco de dados, autenticação, armazenamento, edge functions",
  "mcpIntegrations.catalog.neon.description":
    "Trabalhe com projetos Postgres serverless.",
  "mcpIntegrations.catalog.neon.useCase":
    "Gerenciamento de banco de dados, Postgres serverless, armazenamento de dados",
  "mcpIntegrations.catalog.stripe.description":
    "Gerencie pagamentos, assinaturas e clientes.",
  "mcpIntegrations.catalog.stripe.useCase":
    "Pagamentos, assinaturas, faturamento, gestão de clientes",
  "mcpIntegrations.catalog.atlassian.description":
    "Leia e edite issues do Jira e conteúdo do Confluence.",
  "mcpIntegrations.catalog.atlassian.useCase":
    "Gestão de projetos, acompanhamento de issues, documentação, colaboração em equipe",
  "mcpIntegrations.catalog.atlassian.setupNote":
    "Peça ao administrador da Atlassian para permitir o domínio do app Clips e ativar o Rovo/MCP com as permissões de leitura, escrita e pesquisa para o seu site do Jira.",
  "mcpIntegrations.catalog.cloudflare.description":
    "Pesquise e opere serviços da Cloudflare pela integração dela.",
  "mcpIntegrations.catalog.cloudflare.useCase":
    "DNS, Workers, domínios, segurança, observabilidade, APIs da plataforma",
  "mcpIntegrations.catalog.cloudflare.setupNote":
    "O diretório de integrações gerenciadas da Cloudflare inclui integrações específicas por produto e a integração ampla de API. Revise os escopos e escolha o endpoint mais restrito que atenda ao seu fluxo de trabalho.",
  "mcpIntegrations.catalog.grafana.description":
    "Consulte métricas, logs e dados de observabilidade do Grafana Cloud.",
  "mcpIntegrations.catalog.grafana.useCase":
    "Observabilidade, métricas, logs, traces, dashboards",
  "mcpIntegrations.catalog.grafana.setupNote":
    "O Grafana Cloud MCP está em prévia pública e exige acesso ao MCP do Grafana Cloud Assistant. Ele funciona apenas no Grafana Cloud hospedado. O Grafana auto-hospedado precisa do servidor MCP local.",
  "mcpIntegrations.catalog.gitlab.description":
    "Leia e gerencie projetos, issues e merge requests do GitLab.",
  "mcpIntegrations.catalog.gitlab.useCase":
    "Repositórios, issues, merge requests, CI/CD, análise de código",
  "mcpIntegrations.catalog.gitlab.setupNote":
    "A integração do GitLab está em beta. No GitLab.com, um administrador do grupo de nível superior precisa permitir o acesso da integração antes que o OAuth possa ser concluído. Instâncias autogerenciadas têm uma configuração equivalente na instância.",
  "mcpIntegrations.catalog.figma.description":
    "Traga o contexto de design e as ações de canvas do Figma para um agente.",
  "mcpIntegrations.catalog.figma.useCase":
    "Arquivos de design, componentes, variáveis, design systems, canvas",
  "mcpIntegrations.catalog.figma.setupNote":
    "A integração do Figma só permite clientes listados no catálogo de integrações do Figma, então este endpoint remoto ainda não consegue se conectar a partir do Agent-Native. Use a alternativa pela API REST do Figma com um token de acesso pessoal para ler o contexto de arquivos e nós. As ações de canvas continuam indisponíveis até que o Figma aprove o Agent-Native.",
  "mcpIntegrations.catalog.canva.description":
    "Pesquise, crie e atualize designs e recursos do Canva.",
  "mcpIntegrations.catalog.canva.useCase":
    "Designs, modelos, recursos, kits de marca, exportações, colaboração",
  "mcpIntegrations.catalog.canva.setupNote":
    "A integração do Canva usa OAuth por usuário e exige que os clientes permitam os domínios canva.com e canva.ai do Canva. Confirme a configuração atual de redirecionamento e do cliente na documentação de integração do Canva antes de conectar.",
  "mcpIntegrations.catalog.vercel.description":
    "Pesquise a documentação da Vercel e inspecione projetos, implantações e logs.",
  "mcpIntegrations.catalog.vercel.useCase":
    "Implantações, projetos, logs, domínios, hospedagem, documentação",
  "mcpIntegrations.catalog.vercel.setupNote":
    "A integração da Vercel só aceita clientes de IA revisados e aprovados. O Agent-Native precisa ser adicionado à lista de clientes compatíveis da Vercel para que uma conexão genérica do framework funcione.",
  "mcpIntegrations.catalog.github.description":
    "Leia repositórios, issues, pull requests e contexto de código.",
  "mcpIntegrations.catalog.github.useCase":
    "Repositórios, issues, pull requests, código, análise de engenharia",
  "mcpIntegrations.catalog.github.setupNote":
    "O provedor de login do GitHub não permite que apps se registrem sozinhos, então o botão Conectar não consegue concluir o OAuth. Conecte-se com um token de acesso pessoal do GitHub. Observe que as organizações podem aplicar políticas de acesso de OAuth Apps.",
  "mcpIntegrations.catalog.slack.description":
    "Pesquise conversas do Slack e realize ações no espaço de trabalho pela integração dele.",
  "mcpIntegrations.catalog.slack.useCase":
    "Mensagens, canais, pessoas, memória da empresa, fluxos de trabalho",
  "mcpIntegrations.catalog.slack.setupNote":
    "A integração do Slack exige um app do Slack registrado com um ID de app fixo. O registro dinâmico de clientes não é compatível, e somente apps do Slack Marketplace ou apps internos podem se conectar. Use o fluxo OAuth de mensagens gerenciado do Slack para os fluxos de trabalho do Agent-Native.",
  "mcpIntegrations.catalog.asana.description":
    "Pesquise e gerencie tarefas, projetos e dados do gráfico de trabalho do Asana.",
  "mcpIntegrations.catalog.asana.useCase":
    "Tarefas, projetos, portfólios, planejamento, carga de trabalho",
  "mcpIntegrations.catalog.asana.setupNote":
    "A integração de agente do Asana exige um app OAuth pré-registrado e não aceita registro dinâmico de clientes. Configure um cliente de app do Asana antes de conectar.",
  "mcpIntegrations.catalog.hubspot.description":
    "Pesquise e atualize registros do CRM do HubSpot pela integração dele.",
  "mcpIntegrations.catalog.hubspot.useCase":
    "CRM, contatos, empresas, negócios, tickets, análise de clientes",
  "mcpIntegrations.catalog.hubspot.setupNote":
    "Cada pessoa conecta sua própria conta do HubSpot depois que um proprietário configura o HubSpot MCP Auth App.",
  "mcpIntegrations.hubspot.setupTitle": "Configurar o HubSpot MCP",
  "mcpIntegrations.hubspot.dialogDescription":
    "Um proprietário configura o HubSpot MCP uma vez. Depois, cada membro conecta a própria conta.",
  "mcpIntegrations.hubspot.workspaceSetupStatus":
    "É necessário configurar o espaço de trabalho",
  "mcpIntegrations.hubspot.setupChecking":
    "Verificando a configuração do espaço de trabalho…",
  "mcpIntegrations.hubspot.setupUnavailable":
    "Status da configuração indisponível",
  "mcpIntegrations.hubspot.setupUnavailableDescription":
    "Não foi possível verificar as configurações OAuth do espaço de trabalho. Tente novamente.",
  "mcpIntegrations.hubspot.ownerSetupDescription":
    "Crie um HubSpot MCP Auth App e adicione o ID e o segredo do cliente em Agent-Native settings → API keys.",
  "mcpIntegrations.hubspot.memberSetupDescription":
    "Peça a um proprietário para criar um HubSpot MCP Auth App e adicionar o ID e o segredo do cliente em Agent-Native settings → API keys. Depois da configuração, você poderá conectar sua própria conta do HubSpot.",
  "mcpIntegrations.hubspot.noWorkspaceDescription":
    "Entre em um espaço de trabalho antes de conectar o HubSpot MCP.",
  "mcpIntegrations.hubspot.configureWorkspaceCredentials":
    "Adicionar credenciais do espaço de trabalho",
  "mcpIntegrations.hubspot.refreshSetupStatus": "Verificar novamente",
  "mcpIntegrations.hubspot.retrySetupStatus": "Tentar novamente",
  "mcpIntegrations.catalog.pylon.description":
    "Pesquise e atualize dados de suporte do Pylon.",
  "mcpIntegrations.catalog.pylon.useCase":
    "Suporte ao cliente, problemas, contas, contatos, conversas",
  "mcpIntegrations.catalog.pylon.setupNote":
    "Ative o acesso MCP do Pylon para os usuários relevantes e ligue o servidor MCP no Pylon antes de conectar. O Pylon exige uma licença de Member ou Admin e usa apenas OAuth do usuário.",
  "mcpIntegrations.catalog.intercom.description":
    "Pesquise conversas e o conhecimento de suporte ao cliente.",
  "mcpIntegrations.catalog.intercom.useCase":
    "Suporte ao cliente, conversas, contatos, conteúdo da central de ajuda",
  "mcpIntegrations.catalog.intercom.setupNote":
    "A integração do Intercom usa OAuth e está disponível para espaços de trabalho hospedados nos EUA. Confirme a região do espaço de trabalho e os escopos solicitados durante a autorização.",
  "mcpIntegrations.catalog.monday.description":
    "Trabalhe com quadros, itens e fluxos de trabalho da equipe.",
  "mcpIntegrations.catalog.monday.useCase":
    "Gestão do trabalho, quadros, projetos, tarefas, operações da equipe",
  "mcpIntegrations.catalog.monday.setupNote":
    "A integração do monday.com usa OAuth via Streamable HTTP. Escolha o espaço de trabalho e as permissões a compartilhar durante a autorização.",
  "mcpIntegrations.catalog.webflow.description":
    "Leia e atualize sites e conteúdo do Webflow.",
  "mcpIntegrations.catalog.webflow.useCase":
    "Sites, CMS, conteúdo do site, publicação, fluxos de trabalho de design",
  "mcpIntegrations.catalog.webflow.setupNote":
    "A integração do Webflow usa OAuth. Os recursos do Designer podem instalar o Bridge App do Webflow durante a autorização. O acesso à Data API está disponível separadamente.",
  "mcpIntegrations.catalog.paypal.description":
    "Trabalhe com pagamentos, faturas e dados de comércio do PayPal.",
  "mcpIntegrations.catalog.paypal.useCase":
    "Pagamentos, faturas, transações, operações de lojista",
  "mcpIntegrations.catalog.paypal.setupNote":
    "O PayPal oferece descoberta e login OAuth para a integração de agente remota. O Agent-Native usa o endpoint /sse atualmente ativo. Revise as permissões de lojista antes de autorizar.",
  "mcpIntegrations.catalog.box.description":
    "Pesquise e gerencie arquivos e pastas no Box.",
  "mcpIntegrations.catalog.box.useCase":
    "Arquivos, pastas, conteúdo corporativo, pesquisa, colaboração",
  "mcpIntegrations.catalog.box.setupNote":
    "A integração do Box está em beta e precisa ser ativada por um administrador. Clientes personalizados também precisam de Box Integration Credentials, uma URI de redirecionamento e escopos aprovados.",
  "mcpIntegrations.catalog.builder.description":
    "Pesquise conteúdo do Builder Publish e de Hybrid Spaces.",
  "mcpIntegrations.catalog.builder.useCase":
    "Modelos de conteúdo, páginas, entradas, Publish e Hybrid Spaces",
  "mcpIntegrations.catalog.builder.setupNote":
    "O Builder CMS MCP usa OAuth com registro dinâmico de clientes. Ele só se conecta a Publish ou Hybrid Spaces, e o fluxo de autorização pede que você selecione o Space.",
  "mcpIntegrations.catalog.netlify.description":
    "Inspecione e opere sites e implantações da Netlify.",
  "mcpIntegrations.catalog.netlify.useCase":
    "Sites, implantações, builds, domínios, operações de hospedagem",
  "mcpIntegrations.catalog.netlify.setupNote":
    "A Netlify documenta uma configuração de integração remota para clientes compatíveis. Revise as permissões do site e da equipe antes de concluir o OAuth.",
  "mcpIntegrations.catalog.zapier.description":
    "Conecte ferramentas a milhares de ações de apps.",
  "mcpIntegrations.catalog.zapier.useCase":
    "Automação, fluxos de trabalho, ações de apps, operações entre serviços",
  "mcpIntegrations.catalog.zapier.setupNote":
    "A integração de agente do Zapier usa uma conexão e um token criados pelo usuário para clientes não listados. Crie a conexão no Zapier e cole o token bearer gerado no campo de cabeçalho.",
  "mcpIntegrations.auth.none": "Sem autenticação",
  "mcpIntegrations.auth.headers": "Cabeçalho",
  "mcpIntegrations.auth.oauth": "OAuth",
  "mcpIntegrations.status.beta": "Beta",
  "mcpIntegrations.status.setupRequired": "Configuração do provedor",
  "mcpIntegrations.status.clientRestricted": "Somente clientes aprovados",
  "mcpIntegrations.status.verified": "Verificado",
  "mcpIntegrations.status.preflightOnly": "Somente verificação prévia",
  "mcpIntegrations.status.restricted": "Restrito",
  "connection.connecting": "Conectando…",
  "connection.notNow": "Agora não",
  "connection.failed": "Falha na conexão",
  "connection.adminRequired":
    "Peça a um administrador do espaço de trabalho para conectar este serviço.",
  "limit.account": "sua conta",
  "limit.descriptionAll":
    "O agente usou todas as etapas disponíveis. Continue em uma nova interação ou aumente primeiro o limite de {{scope}}.",
  "limit.descriptionWithCount":
    "O agente usou {{formattedCount}} etapas. Continue em uma nova interação ou aumente primeiro o limite de {{scope}}.",
  "limit.keepGoing": "Continuar",
  "limit.maxSteps": "Máximo de etapas",
  "limit.namedOrganization": "organização {{organization}}",
  "limit.organization": "a organização",
  "limit.ownerOnly":
    "Somente proprietários e administradores da organização podem alterar este limite.",
  "limit.reached": "Limite de etapas atingido",
  "limit.saveAndContinue": "Salvar e continuar",
  "message.actions": "Ações da mensagem",
  "message.copyMessage": "Copiar mensagem",
  "message.copyRequestId": "Copiar ID da solicitação",
  "message.usage": "Uso",
  "message.usageLoading": "Carregando uso…",
  "message.usageUnavailable": "Uso indisponível",
  "message.usageNotRecorded": "Uso não registrado",
  "message.usageIncomplete":
    "Não foi possível classificar parte do uso; os totais estão ocultos.",
  "message.usageReportedCost": "Custo {{amount}}",
  "message.usageEstimatedCost": "Custo estimado {{amount}}",
  "message.usageBuilderCredits": "Créditos Builder usados {{amount}}",
  "message.usageEstimatedBuilderCredits":
    "Créditos Builder estimados {{amount}}",
  "message.usageMixedCost": "Custo informado e estimado {{amount}}",
  "message.usageMixedBuilderCredits":
    "Créditos Builder informados e estimados {{amount}}",
  "message.requestIdUnavailable": "ID da solicitação indisponível",
  "message.unavailable": "A mensagem não está mais disponível nesta conversa.",
  "message.navigationUnavailable":
    "A navegação da conversa não está disponível.",
  "message.edit": "Editar mensagem",
  "message.forkChat": "Bifurcar chat",
  "message.mobileInteractiveTitle": "Conteúdo interativo",
  "message.mobileInteractiveDescription":
    "Esta visualização interativa está disponível no chat da web, mas ainda não no chat nativo.",
  "message.missingFinal":
    "O agente parou sem enviar uma mensagem final. Peça para ele continuar ou tente novamente.",
  "message.messages": "Mensagens",
  "message.nextBranch": "Próxima ramificação",
  "message.noRestoreRun":
    "Esta mensagem não possui uma execução para restaurar.",
  "message.previousBranch": "Ramificação anterior",
  "message.regenerate": "Gerar resposta novamente",
  "message.restoreFailed": "Falha ao restaurar ({{status}}).",
  "message.restoreQuestion": "Restaurar até aqui?",
  "message.revertChanged": "Serão alterados",
  "message.revertAdded": "Voltarão",
  "message.revertRemoved": "Serão removidos",
  "message.revertBoard": "A tela será alterada",
  "message.revertSettings": "As configurações do design serão alteradas",
  "message.revertByAgent": "Edição do agente",
  "message.revertByUser": "Edição manual",
  "message.revertPreviewFailed": "Não foi possível listar as alterações.",
  "message.revertQuestion":
    "Reverter para este ponto? As alterações feitas depois serão perdidas.",
  "message.restoreRequestFailed": "Falha na solicitação de restauração.",
  "message.historyUnavailable":
    "Não foi possível carregar o histórico de alterações.",
  "message.threadNotFound":
    "Esta conversa não está mais disponível. Inicie uma nova conversa ou tente novamente se isso for inesperado.",
  "message.restoring": "Restaurando...",
  "message.revertHere": "Reverter até aqui",
  "message.revertToBeginning": "Reverter ao início",
  "message.sentAt": "Enviado às {{time}}",
  "plan.act": "Agir",
  "plan.implement": "Implementar",
  "plan.ready": "Plano pronto",
  "plan.switchToAct": "Mudar para o modo de ação",
  "queue.count": "{{count}} na fila",
  "queue.label": "Mensagens na fila",
  "queue.followUp": "Enviar uma mensagem de acompanhamento...",
  "queue.followUpWithCount":
    "{{count}} na fila — enviar uma mensagem de acompanhamento...",
  "queue.remove": "Remover da fila",
  "queue.sendNow": "Enviar agora",
  "queue.sendNowHint": "Envia esta mensagem na próxima etapa do agente",
  "queue.sendNext": "Enviar em seguida",
  "queue.sendNextHint": "Enviar após o término da resposta atual",
  "queue.moreActions": "Mais ações",
  "recovery.connectingBuilder": "Configurando o Builder.io",
  "recovery.copyDebug": "Copiar informações de depuração",
  "recovery.copyFailed": "Falha ao copiar",
  "recovery.leaseLost":
    "A execução do agente foi interrompida porque o servidor perdeu o acompanhamento. Alguns resultados não salvos podem estar ausentes.",
  "recovery.leaseAttachmentUnavailable":
    "Um arquivo da mensagem original não está disponível. Anexe-o a uma nova mensagem para continuar.",
  "recovery.continueUnavailable":
    "Esta execução não pode mais ser continuada. Envie uma mensagem para seguir.",
  "errorMessages.invalidAttachmentNamed":
    "O provedor do modelo não conseguiu ler {{name}}. Para imagens, use um PNG, JPEG, GIF ou WebP menor; para documentos, use um formato compatível ou cole o texto relevante. Se for uma URL, confira se ela está acessível publicamente e não expirou antes de anexá-la novamente.",
  "recovery.resendVerificationEmail":
    "Reenviar e-mail de verificação da conta do aplicativo",
  "recovery.sendingVerificationEmail": "Enviando...",
  "recovery.verificationEmailRequested":
    "E-mail de verificação solicitado. Confira sua caixa de entrada e a pasta de spam.",
  "recovery.verificationEmailFailed":
    "Não foi possível solicitar o e-mail de verificação. Tente novamente.",
  "recovery.retryWithoutAttachment": "Tentar novamente sem o anexo",
  "recovery.retryAttachmentUnavailable":
    "Esta solicitação incluía um arquivo que não pode ser reenviado. Anexe-o novamente no campo de mensagem e tente outra vez.",
  "recovery.deferredSubmissionFailed":
    "Não foi possível enviar esta mensagem. Verifique sua conexão ou a configuração do chat e tente novamente.",
  "recovery.credentialRejected":
    "O provedor do modelo rejeitou as credenciais salvas. Atualize sua conexão com o Builder.io ou a chave do provedor e tente enviar esta mensagem novamente.",
  "codeRequired.builderAgentNotConnected":
    "Os Builder Cloud Agents não estão conectados. Use o Builder.io em Configuração para executar esta operação hospedada de alteração de código. As chaves de provedores de modelos continuam funcionando no chat e em outros recursos de IA, mas não autorizam o Builder Cloud Agent.",
  "recovery.diagnoseRetry": "Diagnosticar e tentar novamente",
  "recovery.forkDescription":
    "Bifurque esta conversa em uma linha de chat separada.",
  "recovery.forkFailed":
    "Não foi possível bifurcar este chat. Tente iniciar um novo chat.",
  "recovery.forking": "Bifurcando...",
  "recovery.newChatHint":
    "Se a nova tentativa resultar no mesmo erro, inicie uma nova sessão de chat e continue a partir das alterações já realizadas.",
  "recovery.peerEndpointBlocked": "Conexão com o outro agente bloqueada",
  "recovery.peerEndpointBlockedHint":
    "A política de rede bloqueou o endereço configurado do outro agente. Um administrador do espaço de trabalho pode verificar a conexão.",
  "recovery.timeoutHistory": "Histórico de tempo limite excedido",
  "recovery.backgroundTimeout":
    "A execução anterior do agente em segundo plano atingiu o limite de tempo antes de terminar. O trabalho parcial foi preservado; continue ou tente novamente a partir daqui.",
  "recovery.noProgress":
    "A execução anterior do agente deixou de mostrar progresso durante a recuperação e foi interrompida antes de continuar em loop.",
  "recovery.stuckTitle": "Este chat parece travado.",
  "recovery.stuckNoProgress":
    "Sem progresso. O agente pode ter atingido o tempo limite do servidor ou perdido a conexão.",
  "recovery.stuckWithDuration":
    "Sem progresso há {{seconds}} s. O agente pode ter atingido o tempo limite do servidor ou perdido a conexão.",
  "recovery.stuckRetrying": "Tentando novamente automaticamente agora.",
  "recovery.statusUnreadable":
    "Não foi possível alcançar o servidor para verificar este chat. Ele pode ter terminado. Vamos continuar tentando.",
  "recovery.statusMismatch":
    "O servidor diz que este chat não está mais em execução. Recarregue para ver o resultado.",
  "recovery.reload": "Recarregar",
  "recovery.statusCheckFailed":
    "Não foi possível acessar o servidor para verificar se o agente ainda está trabalhando. Envie a mensagem novamente para tentar de novo.",
  "recovery.streamEnded":
    "O fluxo anterior do agente terminou durante a recuperação. Continue ou tente novamente para se reconectar à execução.",
  "recovery.reconnectBuilder": "Usar Builder.io",
  "secrets.addCustomKeyNamed": 'Adicionar "{{name}}" como chave personalizada',
  "secrets.chooseKey": "Escolha uma chave",
  "secrets.customKey": "Chave personalizada",
  "secrets.customKeyHint": "Adicione qualquer chave pelo nome",
  "secrets.emptyHint": "Adicione uma chave para usar suas próprias contas.",
  "secrets.emptyMore":
    "e mais {{count}} em Novo, ou adicione qualquer chave personalizada",
  "secrets.emptyTitle": "Nenhuma chave ainda.",
  "secrets.figmaTokenMustBeToken":
    "Cole um token de acesso do Figma, não uma URL de arquivo do Figma.",
  "secrets.fromEnvironment": "Fornecido pelo ambiente de implantação.",
  "secrets.managedInVault":
    "Gerenciado no Vault do espaço de trabalho. Todos os apps deste espaço de trabalho usam este valor.",
  "secrets.openVault": "Abrir Vault",
  "secrets.managedByOwner": "Gerenciado em {{owner}}",
  "secrets.removeCredentials": "Remover credenciais",
  "secrets.confirmRemove": "Remover",
  "secrets.sharedKeysKept":
    "Algumas chaves compartilhadas não foram removidas. Somente administradores do workspace podem removê-las.",
  "secrets.newKey": "Novo",
  "secrets.noKeysFound": "Nenhuma chave encontrada.",
  "secrets.overridesVault":
    "Esta chave pessoal substitui o valor do Vault do espaço de trabalho. Remova-a para usar a chave do Vault.",
  "secrets.overridesWorkspace":
    "Esta chave pessoal substitui o valor do espaço de trabalho. Remova-a para usar a chave compartilhada.",
  "secrets.setForWorkspace": "Definido para todos neste espaço de trabalho.",
  "secrets.sourceEnvironment": "Ambiente",
  "secrets.sourceVault": "Vault",
  "secrets.sourceWorkspace": "Espaço de trabalho",
  "secrets.statusUnavailable": "Indisponível",
  "secrets.unreadable": "Ilegível",
  "secrets.unreadableHelp":
    "Salvo, mas esta implantação não consegue descriptografá-lo. Salve novamente ou remova.",
  "secrets.required": "Obrigatório",
  "secrets.searchKeys": "Pesquisar chaves...",
  "secrets.usePersonalKey": "Usar uma chave pessoal",
  "credentialChoice.useOrgs": "Usar a da organização",
  "credentialChoice.useMine": "Usar a minha",
  "credentialChoice.mineInUse": "Usada no lugar da chave da organização",
  "credentialChoice.orgsInUse": "A chave da organização é usada no lugar",
  "credentialChoice.orgRowInUse": "Usada no lugar da sua própria chave",
  "credentialChoice.orgRowMineInUse": "Sua própria chave é usada no lugar",
  "credentialChoice.secretsOrgsInUse":
    "Sua chave pessoal está salva, mas o valor do espaço de trabalho é usado no lugar.",
  "credentialChoice.secretsMineInUse":
    "Esta chave pessoal é usada no lugar do valor do espaço de trabalho.",
  "credentialChoice.secretsMineInUseVault":
    "Esta chave pessoal é usada no lugar do valor do Vault do espaço de trabalho.",
  "credentialChoice.secretsOrgRequired":
    "Sua chave pessoal está salva, mas os administradores da sua organização exigem que todos usem o valor do espaço de trabalho.",
  "credentialChoice.secretsOrgRequiredVault":
    "Sua chave pessoal está salva, mas os administradores da sua organização exigem que todos usem o valor do Vault do espaço de trabalho.",
  "credentialChoice.switchFailed": "Não foi possível trocar de chave",
  "secrets.testing": "Testando…",
  "secrets.cannotCheckAlone": "Esta chave não pode ser verificada isoladamente",
  "selection.attached": "{{formattedCount}} caracteres da seleção anexados",
  "selection.clear": "Limpar contexto da seleção",
  "setup.addKeyInSettings": "Adicionar uma chave nas Configurações",
  "setup.addKeyInSettingsDescription": "Para sua conta ou organização.",
  "setup.setEnvironmentVariable": "Definir uma variável de ambiente",
  "setup.setEnvironmentVariableDescription":
    "Uma chave de provedor para todos neste app.",

  "setup.addOwnKeys": "Adicionar suas próprias chaves",
  "setup.builderCredits":
    "O Builder.io inclui créditos gratuitos, ou você pode usar sua própria chave de API.",
  "setup.builderOrOwnKeys":
    "Use o Builder.io (créditos gratuitos) ou adicione as chaves do seu próprio provedor.",
  "setup.reconnectBuilder": "Reconectar Builder.io",
  "setup.connectAi": "Conectar IA",
  "setup.connectBuilder": "Usar Builder.io",
  "setup.connectionsDescription":
    "Gerencie o status da configuração, o acesso ao Builder.io, os segredos do app e as conexões do workspace em um só lugar.",
  "setup.connectPlaceholder": "Conecte a IA para começar a conversar...",
  "setup.connectToChat": "Conectar a IA ao chat",
  "setup.connectToStart": "Conecte a IA para começar a conversar",
  "setup.modelListUnavailable": "Não foi possível carregar os modelos.",
  "setup.providerStatusUnavailable":
    "Não foi possível confirmar se a IA está pronta.",
  "agentNativeClips.meetingAsk.placeholder": "Pergunte o que quiser",
  "agentNativeClips.meetingAsk.ariaLabel":
    "Pergunte o que quiser sobre esta reunião",
  "setup.connected": "Conectado",
  "setup.connectedOrganization": "Conectado — {{organization}}",
  "setup.connectedTo": "Conectado a {{organization}}",
  "setup.freeCredits":
    "Créditos gratuitos para LLM, hospedagem e muito mais — sem necessidade de chave de API",
  "setup.keyProvider": "Provedor de chaves de API",
  "setup.keySaveFailed": "Não foi possível salvar a chave.",
  "setup.storedSecurely":
    "Armazenado com segurança somente para este aplicativo.",
  "status.resuming": "Retomando",
  "status.stillWorking": "Ainda trabalhando",
  "status.thinking": "Pensando",
  "status.working": "Trabalhando",
  "status.workingFor": "Trabalhando há {{duration}}",
  "shell.chat": "Chat",
  "shell.loadingTerminal": "Carregando terminal...",
  "shell.toggleAgent": "Mostrar ou ocultar agente",
  "status.contactingModel": "Contatando o modelo",
  "status.starting": "Iniciando {{activity}}...",
  "status.preparing": "Preparando {{activity}}...",
  "status.writing": "Escrevendo {{activity}}...",
  "status.stillGenerating": "Ainda gerando {{activity}}",
  "status.runningTool": "Executando {{activity}}",
  "tabs.allChats": "Todos os chats",
  "tabs.closeTab": "Fechar aba",
  "tabs.main": "Principal",
  "tabs.newChat": "Novo chat",
  "tabs.subAgent": "Subagente...",
  "tool.askedAgent": "{{agent}} foi consultado",
  "tool.askingAgent": "Consultando {{agent}}...",
  "tool.elapsed": "{{duration}} decorridos",
  "tool.askingAgentFailed": "Erro ao consultar {{agent}}",
  "tool.agentApprovalTitle": "{{agent}} precisa da sua aprovação",
  "tool.agentApprovalReview": "Revisar no {{agent}}",
  "tool.agentApprovalReturn": "Aprove no {{agent}} e depois continue aqui.",
  "tool.agentApprovalContinueMessage": "Aprovei no {{agent}}. Pode continuar.",
  "tool.failedWithoutDetails": "Nenhum detalhe do erro disponível.",
  "tool.input": "Entrada",
  "tool.inputWithLabel": "Entrada - {{label}}",
  "tool.identifierHidden": "[Identificador oculto]",
  "tool.contentOmitted": "[Conteúdo omitido]",
  "tool.circularReference": "[Referência circular]",
  "tool.interrupted":
    "Interrompido antes da confirmação da conclusão — a operação pode ou não ter sido concluída. Verifique antes de tentar novamente.",
  "tool.longRunning":
    "Ainda trabalhando. Atualizações grandes podem levar um ou dois minutos.",
  "tool.ranTools": "{{count}} ferramentas executadas",
  "tool.rawOutput": "Saída bruta da chamada da ferramenta {{tool}}",
  "credentials.ranWith": "Executado com {{sources}}",
  "credentials.ownedByUser": "seu {{credential}}",
  "credentials.ownedByOrg": "{{credential}} da organização",
  "credentials.providerMethod": "{{method}} do {{provider}}",
  "credentials.method.oauth": "OAuth",
  "credentials.method.apiKey": "chave de API",
  "credentials.method.pat": "token de acesso pessoal",
  "credentials.method.botToken": "token de bot",
  "credentials.method.basic": "usuário e senha",
  "credentials.method.serviceAccount": "conta de serviço",
  "credentials.method.clientCredentials": "credenciais de cliente",
  "credentials.method.oauthClient": "aplicativo OAuth",
  "credentials.method.none": "sem credenciais",
  "credentials.scopeUser": "Seu",
  "credentials.scopeOrg": "Da organização",
  "tool.repeated": "Repetido {{count}} vezes",
  "tool.result": "Resultado",
  "tool.subAgentTask": "Tarefa do subagente",
  "thinking.collapsed": "Recolhido",
  "thinking.display": "Raciocínio",
  "thinking.expanded": "Expandido",
  "thinking.hidden": "Oculto",
  "tool.thought": "Raciocínio",
  "tool.thoughtFor": "Raciocinou por {{duration}}",
  "tool.viewOutput": "Ver saída de {{tool}}",
  "tool.worked": "Trabalhou",
  "tool.workedFor": "Trabalhou por {{duration}}",
  "widget.chart": "Gráfico",
  "widget.chartActions": "Ações do gráfico",
  "widget.chartRowsOmitted":
    "Este gráfico mostra apenas algumas das linhas disponíveis.",
  "widget.dataSources": "Fontes de dados",
  "widget.tableActions": "Ações da tabela",
  "widget.dataChart": "Gráfico de dados",
  "widget.dataInsights": "Insights de dados",
  "widget.dataTable": "Tabela de dados",
  "widget.downloadCsv": "Baixar CSV",
  "widget.connectProvider": "Conectar o {{provider}}",
  "widget.loadingToolResult": "Carregando resultado da ferramenta",
  "widget.actionOpen": "Abrir",
  "widget.actionBestSharedTime": "Melhor horário em comum",
  "widget.actionUseThisTime": "Usar este horário",
  "widget.actionReview": "Revisar / editar",
  "widget.actionDraftSaved": "Salvo nos rascunhos",
  "widget.actionScheduledEmail": "E-mail agendado",
  "widget.actionBookingLink": "Link de agendamento",
  "widget.actionDurationMinutes": "{{count}} min",
  "widget.actionDraftSavedDetail": "Salvo nos rascunhos · {{recipient}}",
  "widget.actionUndo": "Desfazer",
  "widget.actionUndoing": "Desfazendo…",
  "widget.actionUndoFailed": "Não foi possível desfazer",
  "widget.actionUndoUnknown": "Estado de desfazer desconhecido",
  "widget.actionChanges": "{{count}} alterações",
  "widget.actionChanges_one": "{{count}} alteração",
  "widget.actionChanges_many": "{{count}} alterações",
  "widget.actionChanges_other": "{{count}} alterações",
  "widget.actionStatus.suggested": "Sugerido",
  "widget.actionStatus.created": "Criado",
  "widget.actionStatus.draft": "Rascunho",
  "widget.actionStatus.draftReview": "Aguardando revisão",
  "widget.actionStatus.updated": "Atualizado",
  "widget.actionStatus.deleted": "Excluído",
  "widget.actionStatus.sent": "Enviado",
  "widget.actionStatus.scheduled": "Agendado",
  "widget.actionStatus.enabled": "Ativado",
  "widget.actionStatus.disabled": "Desativado",
  "widget.actionStatus.undone": "Desfeito",
  "widget.preferenceAutomatic": "Automático",
  "widget.appearancePreset.default": "Padrão",
  "widget.appearancePreset.warm": "Quente",
  "widget.appearancePreset.ocean": "Oceano",
  "widget.appearancePreset.forest": "Floresta",
  "widget.appearancePreset.rose": "Rosa",
  "widget.appearancePreset.slate": "Ardósia",
  "widget.noRows": "Nenhuma linha",
  "widget.points": "{{formattedCount}} pontos",
  "widget.rows": "{{formattedCount}} linhas",
  "widget.sampled": "amostrado",
  "commands.clearShort": "Iniciar um novo bate-papo",
  "commands.newShort": "Iniciar um novo bate-papo",
  "composer.activeAppContext": "Contexto de aplicativo ativo",
  "composer.actMode": "Modo de ação",
  "composer.add": "Adicionar...",
  "composer.addOwnKeys": "Chaves personalizadas",
  "composer.assets.closePicker": "Fechar seletor de imagens",
  "composer.assets.contextTitle": "Imagem: {{title}}",
  "composer.assets.generatedImage": "Imagem gerada",
  "composer.assets.generateImage": "Gerar imagem",
  "composer.assets.invalidUrl":
    "O URL do seletor de imagens configurado não é válido.",
  "composer.assets.loadingPicker": "Carregando o seletor Assets",
  "composer.assets.openPicker": "Abrir o seletor de imagens do Assets",
  "composer.assets.openSecurely":
    "Abra Assets em uma nova guia para fazer login e escolher uma imagem com segurança.",
  "composer.assets.pickerTitle": "Seletor de imagens do Assets",
  "composer.auto": "Auto",
  "composer.builderModelCredits":
    "Créditos grátis para Claude, OpenAI e Gemini",
  "composer.chatGptSubscription": "Assinatura do ChatGPT",
  "composer.chatgptManageUsage": "Gerenciar uso",
  "composer.chatgptPlanUsing": "Usando o plano do ChatGPT",
  "composer.closePreview": "Fechar visualização",
  "composer.configureProviderKeys":
    "Configurar Anthropic, OpenAI ou outro provedor",
  "composer.connectAbove": "Conecte um provedor de IA acima para continuar...",
  "composer.connectBuilder": "Usar Builder.io",
  "composer.connectKeys": "Conectar chaves",
  "composer.connectAgent": "Conectar agente",
  "composer.connectingBuilder": "Configurando o Builder.io…",
  "composer.costHigher": "Custo mais alto",
  "composer.costLower": "Menor custo",
  "composer.costMedium": "Custo médio",
  "composer.createAutomation": "Criar automação",
  "composer.createAutomationPrefix": "Criar uma automação: ",
  "composer.createExtension": "Criar extensão",
  "composer.createExtensionPrefix": "Criar uma extensão: ",
  "composer.createSkill": "Criar habilidade",
  "composer.createSkillPrefix": "Criar uma habilidade: ",
  "composer.currentDraft": "Rascunho atual",
  "composer.defaultModel": "Modelo padrão",
  "composer.describeAutomation": "Descreva o que você deseja automatizar...",
  "composer.describeExtension":
    "Descreva a extensão interativa que você deseja construir...",
  "composer.describeSchedule": "Descreva o que deve acontecer e quando...",
  "composer.describeSkill": "Descreva a habilidade que você deseja criar...",
  "composer.documentTooLarge":
    '"{{name}}" tem {{size}} MB. {{label}} são limitados a {{maxSize}} MB para não ultrapassar o tamanho máximo da mensagem. Reduza o arquivo ou divida-o em partes menores.',
  "composer.requestTooLarge":
    "Esta mensagem e seus anexos são grandes demais para enviar. Remova um anexo ou encurte a mensagem.",
  "composer.file": "arquivo",
  "composer.imageModel": "Modelo de imagem",
  "composer.imagePreview": "Visualização da imagem",
  "composer.loadingModels": "Carregando modelos",
  "composer.loadingModelsProgress": "Carregando modelos…",
  "composer.menu.createAutomation": "Criar automação",
  "composer.menu.createAutomationDescription":
    "Configurar uma regra do tipo “se X, faça Y”",
  "composer.menu.createExtension": "Criar extensão",
  "composer.menu.createExtensionDescription":
    "Criar uma extensão de miniaplicativo",
  "composer.menu.createSkill": "Criar habilidade",
  "composer.menu.createSkillDescription":
    "Ensine ao agente uma nova habilidade",
  "composer.menu.generateImage": "Gerar imagem",
  "composer.menu.generateImageDescription":
    "Abrir o seletor de imagens do Assets",
  "composer.integrations.connect": "Conectar uma integração…",
  "composer.integrations.empty":
    "Nenhuma integração disponível para este aplicativo.",
  "composer.integrations.loadFailed":
    "Não foi possível carregar as integrações.",
  "composer.integrations.manage": "Gerenciar integrações…",
  "composer.menu.integrations": "Integrações",
  "composer.menu.integrationsDescription":
    "Conectar ferramentas e serviços ao agente",
  "composer.useIntegration": "Usar {{integration}}",
  "composer.useIntegrationTools": "Usar as ferramentas de {{integration}}",
  "composer.menu.scheduleTask": "Agendar tarefa",
  "composer.menu.scheduleTaskDescription":
    "Executar algo conforme uma programação",
  "composer.menu.uploadFile": "Arquivos e imagens",
  "composer.menu.searchWorkspace": "Pesquisar no espaço de trabalho…",
  "composer.menu.references": "Referências",
  "composer.menu.referenceFile": "Referenciar um arquivo",
  "composer.menu.attachToMessage": "Adicionar contexto",
  "composer.menu.commands": "Comandos",
  "composer.menu.uploadFileDescription":
    "Imagens, PDFs, texto/código, JSON, CSV",
  "composer.messageAgent": "Enviar mensagem ao agente...",
  "composer.model": "Modelo",
  "composer.needsApiKey": "requer uma chave de API",
  "composer.pageTitle": "Título da página",
  "composer.pastedImageError":
    "Não foi possível anexar a imagem colada. Experimente um formato diferente.",
  "composer.pastedTextError": "Não foi possível anexar o texto colado.",
  "composer.plan": "Plano",
  "composer.previewAttachment": "Visualização {{name}}",
  "composer.reasoning": "Raciocínio",
  "composer.reasoningEffort.auto": "Auto",
  "composer.reasoningEffort.high": "Alto",
  "composer.reasoningEffort.low": "Baixo",
  "composer.reasoningEffort.max": "Máx.",
  "composer.reasoningEffort.medium": "Médio",
  "composer.reasoningEffort.minimal": "Mínimo",
  "composer.reasoningEffort.none": "Nenhum",
  "composer.reasoningEffort.xhigh": "Extra alto",
  "composer.removeContext": "Remover contexto {{name}}",
  "composer.removeReference": "Remover referência {{name}}",
  "composer.route": "Rota",
  "composer.scheduleTask": "Agendar tarefa",
  "composer.scheduleTaskPrefix": "Crie um trabalho recorrente: ",
  "composer.selectedReferences": "Referências selecionadas",
  "composer.sendMessage": "Enviar mensagem",
  "composer.select": "Selecionar",
  "composer.selectContextFull":
    "O contexto está cheio. Remova um item antes de selecionar outro.",
  "composer.selectContextTooLarge":
    "Esse objeto é grande demais para ser adicionado como contexto.",
  "composer.skill.added": 'Habilidade "{{name}}" adicionada',
  "composer.skill.back": "Voltar",
  "composer.skill.content": "Conteúdo",
  "composer.skill.createDescription":
    "Descreva uma habilidade e deixe o agente elaborá-la",
  "composer.skill.createNew": "Criar nova habilidade",
  "composer.skill.name": "Nome da habilidade",
  "composer.skill.review": "Revise o conteúdo de {{name}} antes de salvar.",
  "composer.skill.savedAt": "Salvo em",
  "composer.skill.saveFailed": "Falha ao salvar o arquivo de habilidade",
  "composer.skill.selectedFile": "o arquivo selecionado",
  "composer.skill.uploadDescription": "Importe um arquivo SKILL.md existente",
  "composer.skill.uploadFailedStatus": "Falha no upload ({{status}})",
  "composer.skill.uploadFile": "Carregar arquivo de habilidade",
  "composer.upload": "Carregar",
  "composer.uploadFailed":
    "Não foi possível fazer upload do arquivo selecionado.",
  "composer.imageTooLargeToAttach":
    '"{{name}}" tem {{size}} MB; imagens acima de {{limit}} MB não podem ser anexadas. Use uma imagem menor.',
  "composer.imageTooManyPixelsToAttach":
    '"{{name}}" tem {{megapixels}} megapixels; imagens acima de {{limit}} megapixels não podem ser anexadas. Use uma imagem menor.',
  "composer.fileTooLarge":
    "Este arquivo é maior que o limite de upload de {{size}} MB.",
  "composer.sessionExpired":
    "Sua sessão expirou. Entre novamente e envie sua mensagem outra vez.",
  "composer.unsupportedFileType": "Este tipo de arquivo não é compatível.",
  "composer.uploadBuilderReconnect":
    "Sua conexão com o Builder.io precisa ser restabelecida. Reconecte o Builder em Configurações e tente novamente.",
  "composer.uploadUnavailable":
    "O upload de arquivos não está disponível no momento. Tente novamente em instantes.",
  "composer.uploadOffline":
    "O upload não conseguiu chegar ao servidor. Verifique sua conexão e tente novamente.",
  "composer.submissionNotReady":
    "O chat ainda não está pronto para enviar. Aguarde um momento e envie novamente.",
  "composer.submissionScopeChanged":
    "Este chat mudou antes de sua mensagem ser enviada. Envie-a novamente.",
  "composer.attachmentNotSaved": "Não salvo com este chat",
  "composer.useAttachedContext": "Use o contexto anexado.",
  "mentions.commands": "Comandos",
  "mentions.learnMore": "Saber mais",
  "mentions.noResults": "Nenhum resultado encontrado",
  "mentions.noSkills": "Nenhuma habilidade disponível",
  "mentions.skillsLoadFailed":
    "Não foi possível carregar as habilidades. Feche e reabra o menu para tentar novamente.",
  "mentions.sections.agents": "Agentes",
  "mentions.sections.connectedAgents": "Agentes Conectados",
  "mentions.sections.files": "Arquivos",
  "mentions.sections.other": "Outro",
  "mentions.keyHintClose": "esc fechar",
  "mentions.keyHintMove": "↑↓ mover",
  "mentions.keyHintPick": "↵ marcar",
  "mentions.skills": "Habilidades",
  "mentions.typeToSearch": "Digite para pesquisar...",
  "pastedText.characters": "{{formattedCount}} caracteres",
  "pastedText.characters_many": "{{formattedCount}} caracteres",
  "pastedText.characters_one": "{{formattedCount}} caractere",
  "pastedText.characters_other": "{{formattedCount}} caracteres",
  "pastedText.lines": "{{formattedCount}} linhas",
  "pastedText.lines_many": "{{formattedCount}} linhas",
  "pastedText.lines_one": "{{formattedCount}} linha",
  "pastedText.lines_other": "{{formattedCount}} linhas",
  "pastedText.preview": "Visualizar texto colado",
  "pastedText.remove": "Remover texto colado",
  "pastedText.title": "Texto colado",
  "voice.dictation.start": "Ditar ({{shortcut}})",
  "voice.dictation.startPlain": "Ditar",
  "voice.dictation.stopRecording": "Parar gravação",
  "voice.dictation.transcribing": "Transcrevendo…",
  "voiceMode.errors.channelDisconnected":
    "O canal de controle de voz em tempo real foi desconectado.",
  "voiceMode.errors.connectionFailed": "A conexão de voz em tempo real falhou.",
  "voiceMode.errors.connectionTimedOut":
    "A conexão de voz em tempo real expirou.",
  "voiceMode.errors.offerFailed": "O navegador não criou uma oferta de áudio.",
  "voiceMode.errors.responseFailed":
    "OpenAI não conseguiu completar a resposta de voz.",
  "voiceMode.errors.sessionFailed":
    "A sessão de voz em tempo real encontrou um erro.",
  "voiceMode.errors.unsupported":
    "Este navegador não oferece suporte a conversas de voz em tempo real.",
  "voiceMode.settings.autoLanguage": "Auto",
  "voiceMode.settings.defaultMicrophone": "Padrão do sistema",
  "voiceMode.settings.intelligence": "Inteligência",
  "voiceMode.settings.intelligenceLevels.balanced": "Equilibrado",
  "voiceMode.settings.intelligenceLevels.deep": "Profundo",
  "voiceMode.settings.intelligenceLevels.instant": "Instantâneo",
  "voiceMode.settings.language": "Idioma",
  "voiceMode.settings.languages.de": "Alemão",
  "voiceMode.settings.languages.en": "Inglês",
  "voiceMode.settings.languages.es": "Espanhol",
  "voiceMode.settings.languages.fr": "Francês",
  "voiceMode.settings.languages.it": "Italiano",
  "voiceMode.settings.languages.ja": "Japonês",
  "voiceMode.settings.languages.ko": "Coreano",
  "voiceMode.settings.languages.pt": "Português",
  "voiceMode.settings.languages.zh": "Chinês",
  "voiceMode.settings.microphone": "Microfone",
  "voiceMode.settings.microphoneNumber": "Microfone {{number}}",
  "voiceMode.settings.microphoneSwitchFailed":
    "Não foi possível trocar de microfone. Seu microfone atual ainda está ativo.",
  "voiceMode.settings.voiceChangePending":
    "Sua nova voz será aplicada na próxima vez que você iniciar o modo de voz.",
  "voiceMode.settings.voiceDescriptions.alloy": "Equilibrado e neutro",
  "voiceMode.settings.voiceDescriptions.ash": "Suave e confiante",
  "voiceMode.settings.voiceDescriptions.ballad": "Quente e expressivo",
  "voiceMode.settings.voiceDescriptions.cedar": "Claro e fundamentado",
  "voiceMode.settings.voiceDescriptions.coral": "Amigável e brilhante",
  "voiceMode.settings.voiceDescriptions.echo": "Claro e direto",
  "voiceMode.settings.voiceDescriptions.marin": "Quente e natural",
  "voiceMode.settings.voiceDescriptions.sage": "Calmo e atencioso",
  "voiceMode.settings.voiceDescriptions.shimmer": "Leve e otimista",
  "voiceMode.settings.voiceDescriptions.verse": "Expressivo e versátil",
  "voiceMode.settings.voiceStyle": "Estilo de voz",
  "transcription.builderCtaDescription":
    "Use o Builder.io para transcrição de maior qualidade, com créditos gratuitos e sem chave de API.",
  "voiceMode.googleRealtimeDescription":
    "As credenciais do Google estão configuradas. Use o Builder.io (plano gratuito disponível) para criar a sessão gerenciada em tempo real.",
  "voiceMode.serviceAccountRealtimeDescription":
    "O JSON da conta de serviço está configurado. Use o Builder.io (plano gratuito disponível) para criar a sessão WebSocket gerenciada em tempo real.",
  "voiceMode.builderGeminiDescription":
    "Use o Builder.io para transcrição com Gemini Flash-Lite e limpeza de texto com Luna. Não é necessária uma chave do Google.",
  "voiceMode.start": "Iniciar conversa por voz",
  "voiceMode.status.connecting": "Conectando",
  "voiceMode.status.ending": "Encerrando o modo de voz",
  "voiceMode.status.error": "O modo de voz precisa de atenção",
  "voiceMode.status.listening": "Ouvindo",
  "voiceMode.status.speaking": "Falando",
  "voiceMode.status.working": "Trabalhando",
  "voiceMode.voiceSettings": "Configurações de voz",
  "duration.hourShort": "h",
  "duration.minuteShort": "min",
  "duration.secondShort": "s",
  "limit.descriptionWithCount_one":
    "O agente usou {{formattedCount}} etapa. Continue em uma nova interação ou aumente primeiro o limite de {{scope}}.",
  "limit.descriptionWithCount_many":
    "O agente usou {{formattedCount}} etapas. Continue em uma nova interação ou aumente primeiro o limite de {{scope}}.",
  "limit.descriptionWithCount_other":
    "O agente usou {{formattedCount}} etapas. Continue em uma nova interação ou aumente primeiro o limite de {{scope}}.",
  "selection.attached_one": "{{formattedCount}} caractere de seleção anexado",
  "selection.attached_many":
    "{{formattedCount}} caracteres de seleção anexados",
  "selection.attached_other":
    "{{formattedCount}} caracteres de seleção anexados",
  "tool.ranTools_one": "{{count}} ferramenta executada",
  "tool.ranTools_many": "{{count}} ferramentas executadas",
  "tool.ranTools_other": "{{count}} ferramentas executadas",
  "widget.points_one": "{{formattedCount}} ponto",
  "widget.points_many": "{{formattedCount}} pontos",
  "widget.points_other": "{{formattedCount}} pontos",
  "widget.rows_one": "{{formattedCount}} linha",
  "widget.rows_many": "{{formattedCount}} linhas",
  "widget.rows_other": "{{formattedCount}} linhas",
  "errorMessages.agentConnection":
    "A conexão do agente foi interrompida. Verifique sua conexão e tente novamente.",
  "errorMessages.attachmentPasswordProtected":
    "Este PDF está protegido por senha e não pode ser lido. Remova a proteção por senha ou cole o texto relevante e tente novamente.",
  "errorMessages.builderAuthentication":
    "O Builder rejeitou as credenciais conectadas. Use o Builder.io novamente em Configurações e tente outra vez.",
  "errorMessages.builderModelUnauthorized":
    "O provedor por trás deste modelo rejeitou a solicitação. Escolha um modelo diferente e tente novamente.",
  "errorMessages.errorPrefix": "Erro: {{message}}",
  "errorMessages.gatewayInternalError":
    "O gateway do modelo teve um erro interno antes de o agente poder responder. Tente novamente em instantes e informe o id de erro abaixo se continuar acontecendo.",
  "errorMessages.modelRefusal":
    "Não posso ajudar com esse pedido. Posso ajudar com outra pergunta.",
  "errorMessages.gatewayNoDetails":
    "O gateway do modelo não retornou detalhes do erro, e o chat não pôde ser recuperado. Aguarde um momento e tente novamente. Se o problema persistir, inicie um novo chat.",
  "errorMessages.creditsLimitReached":
    "Você atingiu o limite de créditos de IA.",
  "errorMessages.inactivityTimeout":
    "A conexão com o agente expirou antes da conclusão. Você pode continuar a partir do trabalho parcial ou tentar novamente.",
  "errorMessages.invalidToolSchema":
    "O esquema de uma ferramenta era inválido, então o modelo rejeitou a solicitação antes de iniciá-la. Você pode ignorar a ferramenta inválida e tentar novamente.",
  "errorMessages.malformedRequest":
    "O provedor do modelo rejeitou esta solicitação por estar malformada, então ela não foi repetida. Tente novamente ou inicie um novo chat se continuar acontecendo.",
  "errorMessages.requestNotRead":
    "O modelo não conseguiu ler esta solicitação porque ela era grande ou complexa demais, por exemplo por ter ferramentas demais, então ela não foi repetida. Inicie um novo chat ou escolha outro modelo.",
  "errorMessages.requestTooLarge":
    "Esta solicitação excedeu o limite de tamanho do servidor (HTTP 413). Inicie um novo chat ou remova anexos ou referências grandes e tente novamente.",
  "errorMessages.capabilityUnavailable":
    "Não foi possível enviar sua mensagem agora. Tente novamente em instantes.",
  "errorMessages.capabilityUnsupported":
    "Este app ainda não pode tentar novamente com segurança o seu prompt salvo. Atualize o app e tente de novo.",
  "errorMessages.runInterrupted": "O agente parou antes de terminar.",
  "errorMessages.runFailed": "A execução do agente falhou.",
  "errorMessages.writeOutcomeUnknown":
    "Parei antes de repetir uma ação de gravação porque uma tentativa anterior pode já ter salvo alterações e não consegui confirmar o resultado. Verifique o que foi salvo antes de tentar novamente.",
  "errorMessages.runUnverified":
    "Este chat perdeu o acompanhamento do agente, que ainda pode estar em execução. Recarregue para ver o progresso.",
  "errorMessages.credentialStoreLookupFailed":
    "Não foi possível ler suas conexões salvas. Reconecte a conexão se o problema continuar.",
  "errorMessages.runSignedOut":
    "Você saiu da sua conta, então este chat não consegue acompanhar o agente. Entre novamente e recarregue.",
  "errorMessages.malformedRequestAttachment":
    "O modelo rejeitou um arquivo anexado, então esta mensagem nunca foi enviada. Remova o anexo e tente novamente: um PDF, um arquivo de texto simples ou uma imagem JPEG, PNG, GIF ou WebP é lido diretamente; outros formatos precisam ser enviados e vinculados.",
  "errorMessages.invalidAttachment":
    "O provedor do modelo não conseguiu ler este anexo. Para imagens, use um PNG, JPEG, GIF ou WebP menor; para documentos, use um formato compatível ou cole o texto relevante. Se for uma URL, confira se ela está acessível publicamente e não expirou antes de anexá-la novamente.",
  "errorMessages.noProviderConnected":
    "Nenhum provedor LLM está conectado. Abra Configurações > Agente > Modelo e conecte o Builder.io ou adicione uma chave de provedor.",
  "errorMessages.openBuilderSpaceSettings":
    "Abrir as configurações do espaço do Builder",
  "errorMessages.providerAuthentication":
    "O provedor do modelo rejeitou a chave de API salva. Atualize-a em Configurações → Integrações → Chaves de API e tente novamente.",
  "errorMessages.providerConfiguration":
    "Este modelo não pode usar ferramentas com as configurações atuais. Troque de modelo em Configurações e tente novamente.",
  "errorMessages.providerHtml": "O provedor retornou uma página de erro HTML.",
  "errorMessages.providerNetwork":
    "Não foi possível acessar o provedor do modelo. Verifique sua conexão e tente novamente.",
  "errorMessages.emailVerificationRequired":
    "Verifique um endereço de e-mail elegível na conta ou no espaço do provedor de IA conectado e tente novamente.",
  "errorMessages.providerRateLimit":
    "O provedor do modelo está limitando temporariamente este chat. Aguarde um momento e tente novamente.",
  "errorMessages.providerTransientRejection":
    "O provedor de IA recusou temporariamente esta solicitação. Isso costuma se resolver em menos de um minuto — tente novamente.",
  "errorMessages.startNewChat": "Iniciar novo chat",
  "errorMessages.outOfCreditsUntil":
    "Você está sem créditos até {{time}}. Mensagens para o agente precisam de créditos.",
  "errorMessages.workspaceOutOfCreditsUntil":
    "Seu espaço de trabalho está sem créditos até {{time}}. O agente precisa de créditos para responder.",
  "errorMessages.addCreditsInBuilder": "Adicionar créditos no Builder",
  "feedback.inaccurate": "Impreciso",
  "feedback.keyboardHint": "{{shortcut}} Enter para enviar",
  "feedback.notHelpful": "Pouco útil",
  "feedback.placeholder": "Conte-nos o que deu errado...",
  "feedback.submit": "Enviar",
  "feedback.submitted": "Feedback enviado",
  "feedback.thumbsDown": "Não gostei",
  "feedback.thumbsUp": "Gostei",
  "feedback.tooSlow": "Muito lento",
  "feedback.reasonMisread": "Entendeu mal meu pedido",
  "feedback.reasonNotDone": "Disse que terminou, mas não terminou",
  "feedback.reasonWrongNumbers": "Números errados",
  "feedback.copyDetails": "Copiar detalhes",
  "feedback.whatWentWrong": "O que deu errado?",
  "feedback.wrongTool": "Ferramenta errada",
  "contextMeter.ariaLabel":
    "Contexto {{percent}}%, {{totalTokens}}{{breakdown}}. Abrir a análise de contexto.",
  "contextMeter.breakdown":
    " no total: {{systemTokens}} do sistema + {{conversationTokens}} da conversa",
  "contextMeter.summary": "Contexto {{percent}}% · {{totalTokens}}",
  "contextMeter.summaryBreakdown":
    " ({{systemTokens}} do sistema + {{conversationTokens}} da conversa)",
  "contextXray.advisory": "Informativo",
  "contextXray.conversation": "{{count}} conversa",
  "contextXray.currentStatus": "Status atual",
  "contextXray.estimated": "estimado",
  "contextXray.estimatedPrefix": " estimado",
  "contextXray.estimatedSuffix": " · estimado",
  "contextXray.evict": "Retirar",
  "contextXray.evicted": "{{count}} retirados",
  "contextXray.evictSegment": "Retirar segmento",
  "contextXray.framework": "Framework",
  "contextXray.free": "{{count}} livres",
  "contextXray.governance.inherited": "Herdado",
  "contextXray.governance.required": "Obrigatório",
  "contextXray.governance.user": "Seu contexto",
  "contextXray.groups.conversation": "Conversa",
  "contextXray.groups.evicted": "Retirados",
  "contextXray.groups.filesRead": "Arquivos lidos",
  "contextXray.groups.pinned": "Fixados",
  "contextXray.groups.taskInstructions": "Tarefa e instruções",
  "contextXray.groups.thinking": "Raciocínio",
  "contextXray.groups.toolResults": "Resultados das ferramentas",
  "contextXray.inspect": "Inspecione {{name}}",
  "contextXray.list": "Lista",
  "contextXray.loading": "Carregando contexto...",
  "contextXray.map": "Mapa",
  "contextXray.messageIndex": "índice de mensagens",
  "contextXray.noActiveSegments": "Nenhum segmento ativo",
  "contextXray.panelTitle": "Análise de contexto",
  "contextXray.partIndex": "índice de partes",
  "contextXray.pin": "Fixar",
  "contextXray.pinned": "{{count}} fixados",
  "contextXray.pinSegment": "Fixar segmento",
  "contextXray.protectedDescription":
    "Este segmento faz parte do turno ativo e ainda não pode ser retirado.",
  "contextXray.protectedDuringTurn": "Protegido durante o turno ativo",
  "contextXray.recordEvictionIntent": "Registrar intenção de retirada",
  "contextXray.restore": "Restaurar",
  "contextXray.restoreSegment": "Restaurar segmento",
  "contextXray.segment": "Segmento",
  "contextXray.showList": "Mostrar lista de contexto",
  "contextXray.showMap": "Mostrar mapa de contexto",
  "contextXray.status.active": "Ativo",
  "contextXray.status.evicted": "Retirado",
  "contextXray.status.pinned": "Fixado",
  "contextXray.status.protected": "Protegido",
  "contextXray.status.summarized": "Resumido",
  "contextXray.system": "{{count}} do sistema",
  "contextXray.systemOrdered": "Sistema · ordenado, não removível",
  "contextXray.tokens": "tokens",
  "contextXray.tokensShare": "tokens · {{share}}%",
  "contextXray.unpin": "Desafixar",
  "contextXray.unpinSegment": "Desafixar segmento",
  "accessGate.deniedTitle": "Você não tem acesso",
  "accessGate.deniedDescription":
    "Peça ao proprietário para compartilhar com você.",
  "accessGate.missingTitle": "Isto não existe",
  "accessGate.missingDescription":
    "O link pode estar errado ou o item pode ter sido excluído.",
  "accessGate.trashedTitle": "Isto está na lixeira",
  "accessGate.trashedDescription": "Restaure para abrir novamente.",
  "accessGate.signedOutTitle": "Entre para continuar",
  "accessGate.signedOutDescription": "Entre com uma conta que tenha acesso.",
  "accessGate.signIn": "Entrar",
  "accessGate.signedInAs": "Você está conectado como {{email}}",
  "accessGate.switchAccount": "Trocar de conta",
  "accessGate.requestDescription":
    "Solicite acesso e o proprietário será notificado.",
  "accessGate.requestSent":
    "Solicitação enviada. O proprietário foi notificado.",
  "accessGate.requestAccess": "Solicitar acesso",
  "accessGate.requestNoteLabel": "Nota (opcional)",
  "accessGate.requestNotePlaceholder": "Adicione uma nota para o proprietário",
  "accessGate.sendRequest": "Enviar solicitação",
  "accessGate.cancel": "Cancelar",
  "accessGate.requestRateLimited":
    "Muitas solicitações no momento. Tente novamente mais tarde.",
  "accessGate.requestFailed":
    "Não foi possível enviar sua solicitação. Tente novamente.",
  "accessGate.signedOutRequestDescription": "Entre para solicitar acesso.",
  "accessRequest.title": "{{name}} está pedindo acesso",
  "accessRequest.approvedTitle": "Acesso permitido",
  "accessRequest.declinedTitle": "Solicitação recusada",
  "accessRequest.allow": "Permitir",
  "accessRequest.decline": "Recusar",
  "accessRequest.unavailableTitle": "Você não pode revisar esta solicitação",
  "accessRequest.unavailableDescription":
    "Ela pode ter sido retirada, ou esta conta não pode gerenciar o acesso.",
  "accessRequest.loadFailed": "Não foi possível carregar esta solicitação.",
  "accessRequest.retry": "Tentar novamente",
  "accessRequest.decisionFailed":
    "Não foi possível salvar sua decisão. Tente novamente.",
  "accessRequest.stale": "Alguém já tratou esta solicitação, ou ela mudou.",
  "share.accessRequests": "Solicitações de acesso",
  "share.accessRequestsLoadFailed":
    "Não foi possível carregar as solicitações de acesso.",
  "share.accessRequestsNewest":
    "Mostrando as {{count}} solicitações mais recentes.",
  "accessRequest.emailFailed":
    "{{name}} já tem acesso, mas não conseguimos enviar um e-mail.",
  "share.allowRequestFrom": "Permitir {{name}}",
  "share.declineRequestFrom": "Recusar {{name}}",
  "share.add": "Adicionar",
  "share.addPeopleEmail": "Adicionar pessoas por e-mail",
  "share.addPeopleOrganization": "Adicionar pessoas da sua organização",
  "share.admin": "Administrador",
  "share.adminDescription": "Pode editar e gerenciar o acesso",
  "share.commenter": "Comentador",
  "share.commenterDescription": "Pode visualizar e adicionar comentários",
  "share.advanced": "Avançado",
  "share.advancedAccess": "Acesso avançado",
  "share.advancedDescription":
    "Controle como o acesso à organização aparece na pesquisa.",
  "share.copied": "Copiado",
  "share.copy": "Copiar",
  "share.shareWithAgents": "Compartilhar com agentes",
  "share.agentContext": "Link de contexto do agente",
  "share.agentContextDescription":
    "Contexto somente leitura para um agente externo.",
  "share.preparingAgentLink": "Preparando link do agente...",
  "share.agentLinkUnavailable": "Não foi possível criar o link do agente.",
  "share.retryAgentLink": "Tentar novamente",
  "share.editor": "Editor",
  "share.editorDescription": "Pode editar",
  "share.generalAccess": "Acesso geral",
  "share.hideInSearch": "Ocultar na pesquisa",
  "share.linkCanStillOpen": "Pessoas com o link ainda podem abrir isto.",
  "share.loading": "Carregando...",
  "share.loadMore": "Ver mais",
  "share.loadFailed":
    "Não foi possível carregar as configurações de compartilhamento.",
  "share.loadPeopleFailed": "Não foi possível carregar pessoas.",
  "share.noAccess": "Ninguém tem acesso ainda.",
  "share.noMatches": "Nenhuma correspondência.",
  "share.noPeopleFound": "Nenhuma pessoa encontrada.",
  "share.notifyPeople": "Notificar pessoas",
  "share.message": "Mensagem",
  "share.addMessage": "Adicionar uma mensagem",
  "share.hideMessage": "Ocultar mensagem",
  "share.messagePlaceholder": "Adicione uma nota curta (opcional)",
  "share.organization": "Organização",
  "share.organizationDescription":
    "Qualquer pessoa na sua organização pode visualizar",
  "share.owner": "Proprietário",
  "share.peopleWithAccess": "Pessoas com acesso",
  "share.canView": "Pode ver",
  "share.canComment": "Pode comentar",
  "share.canEdit": "Pode editar",
  "share.canManageAccess": "Pode gerenciar o acesso",
  "share.onlyPeopleInvited": "Somente pessoas convidadas",
  "share.anyoneInOrganization": "Qualquer pessoa da sua organização",
  "share.anyoneAtOrganization": "Qualquer pessoa da {{organization}}",
  "share.anyoneWithLink": "Qualquer pessoa com o link",
  "share.invite": "Convidar",
  "share.addPeopleOrAgents": "Adicionar pessoas ou agentes",
  "share.you": "você",
  "share.agentBadge": "Agente",
  "share.removeAccess": "Remover acesso",
  "share.loadAgentsFailed": "Não foi possível carregar os agentes.",
  "share.namesUnavailable":
    "Não foi possível carregar os nomes, por isso os e-mails são exibidos.",
  "share.copyLink": "Copiar link",
  "share.copyLinkFailed": "Não foi possível copiar o link.",
  "share.sendTo": "Enviar para",
  "share.openInClaude": "Abrir no Claude",
  "share.openInClaudeCode": "Abrir no Claude Code",
  "share.openInCodex": "Abrir no Codex",
  "share.copyAgentPrompt": "Copiar prompt do agente",
  "share.copyAgentLink": "Copiar link para agentes",
  "share.copyAgentLinkFailed": "Não foi possível copiar o link para agentes.",
  "share.copiedAgentLink": "Link para agentes copiado",
  "share.retryAgentLinkItem": "Tentar link para agentes novamente",
  "share.mcpServerSettings": "Configurações do servidor MCP",
  "share.copiedAgentPrompt": "Prompt do agente copiado",
  "share.copyAgentPromptFailed": "Não foi possível copiar o prompt do agente.",
  "share.agentReadPrompt":
    'Leia este item ({{label}}): {{url}}\n\nUse uma conexão MCP disponível para {{mcpUrl}} e chame {{actions}} com {{idParam}} "{{id}}". Use as permissões atuais da minha conta.\n\nSe essa conexão não existir ou estiver desconectada, peça que eu a conecte e entre na conta: {{connectUrl}}. Depois que eu confirmar, tente a leitura de novo. Se a leitura for negada, me avise.',
  "share.private": "Privado",
  "share.privateDescription": "Somente pessoas com acesso podem visualizar",
  "share.public": "Público",
  "share.publicDescription": "Qualquer pessoa com o link pode visualizar",
  "share.remove": "Remover",
  "share.removeInvitee": "Remover {{email}}",
  "share.role": "Função",
  "share.searching": "Procurando...",
  "share.share": "Compartilhar",
  "share.shareLink": "Compartilhar link",
  "share.shareOptions": "Opções de compartilhamento",
  "share.titleWithResource": 'Compartilhar "{{title}}"',
  "share.titleWithType": "Compartilhar {{type}}",
  "share.triggerWithVisibility": "Compartilhar ({{visibility}})",
  "share.unknownPerson": "Pessoa desconhecida",
  "share.viewer": "Visualizador",
  "share.viewerDescription": "Pode visualizar",
  "share.userGroup": "Grupo de usuários",
  "share.ownedByAnyone": "De qualquer pessoa",
  "share.ownedByMe": "Meus",
  "share.sharedWithMe": "Compartilhado comigo",
  "share.confirmOrganizationTitle": "Compartilhar com sua organização?",
  "share.confirmOrganizationTitleNamed": "Compartilhar com {{organization}}?",
  "share.confirmOrganizationDescription":
    "Todas as pessoas da sua organização, incluindo novos membros, poderão abrir isto e ver tudo o que há nele, incluindo mensagens, arquivos e outros conteúdos. Você pode alterar isso depois.",
  "share.confirmOrganizationDescriptionNamed":
    "Todas as pessoas de {{organization}}, incluindo novos membros, poderão abrir isto e ver tudo o que há nele, incluindo mensagens, arquivos e outros conteúdos. Você pode alterar isso depois.",
  "share.confirmOrganizationAction": "Compartilhar com a organização",
  "share.confirmOrganizationSharing": "Compartilhando...",
  "share.confirmPublicTitle":
    "Compartilhar com qualquer pessoa que tenha o link?",
  "share.confirmPublicDescription":
    "Qualquer pessoa com o link, inclusive fora da sua organização, poderá abrir isto e ver todo o conteúdo. Você pode mudar isso depois.",
  "share.confirmPublicAction": "Compartilhar publicamente",
  "settings.emailTitle": "E-mail",
  "settings.emailChange": "Alterar e-mail",
  "settings.emailChanging": "Enviando...",
  "settings.emailChangeSent":
    "Verifique seu e-mail para confirmar esta alteração.",
  "settings.emailChangeError": "Não foi possível enviar a confirmação.",
  "settings.emailNewLabel": "Novo e-mail",
  "settings.emailNewPlaceholder": "Digite o novo e-mail",
  "usage.builderCredits": "Créditos do Builder",
  "featureFlags.builderCreditReferrals.name": "Indicações de créditos Builder",
  "featureFlags.builderCreditReferrals.description":
    "Mostrar os detalhes de indicação do espaço de trabalho Builder conectado em Uso.",
  "featureFlags.scope.appliesTo": "Aplica-se a",
  "featureFlags.scope.org": "Esta organização",
  "featureFlags.scope.global": "Todas as organizações",
  "featureFlags.scope.setForOrg": "Definido para esta organização",
  "featureFlags.scope.setForGlobal": "Definido para todas as organizações",
  "featureFlags.scope.overridesGlobal":
    "Substitui a regra de todas as organizações",
  "featureFlags.scope.overridesGlobalTooltip":
    "A regra própria desta organização substitui a regra de todas as organizações, que é: {{audience}}.",
  "featureFlags.scope.unreadable": "Não foi possível ler",
  "featureFlags.scope.enableForMeOrg":
    "Adiciona você à regra desta organização",
  "featureFlags.scope.enableForMeGlobal":
    "Adiciona você à regra de todas as organizações",
  "featureFlags.scope.turnOffOrg": "Desativar para esta organização",
  "featureFlags.scope.turnOffGlobal": "Desativar para todas as organizações",
  "featureFlags.scope.turnOffOrgTitle":
    "Desativar {{name}} para esta organização?",
  "featureFlags.scope.turnOffGlobalTitle":
    "Desativar {{name}} para todas as organizações?",
  "featureFlags.scope.turnOffOrgDescription":
    "Isso remove imediatamente o acesso de todas as pessoas desta organização. Você pode configurar um novo lançamento depois.",
  "featureFlags.scope.turnOffGlobalDescription":
    "Isso remove imediatamente o acesso em todas as organizações que não têm uma regra própria. Você pode configurar um novo lançamento depois.",
  "featureFlags.scope.summaryOrg": "Nesta organização: {{audience}}.",
  "featureFlags.scope.summaryGlobal": "Em todas as organizações: {{audience}}.",
  "featureFlags.scope.orgKeepsOwnRule":
    "Esta organização mantém a própria regra.",
  "usage.inviteFriends": "Convide amigos",
  "usage.inviteCredits":
    "Ganhe {{amount}} créditos do Builder quando um amigo assinar.",
  "usage.copyInviteLink": "Copiar link de convite",
  "usage.inviteLinkCopied": "Link de convite copiado",
  "usage.creditBalance": "Saldo do workspace",
  "usage.monthlyLimit": "Limite mensal",
  "usage.dailyDefaultLimit": "Limite diário padrão",
  "usage.creditUsedOfLimit": "{{used}} de {{limit}} usados",
  "usage.creditRemaining": "{{amount}} restantes",
  "usage.creditUsageUnavailable":
    "Não foi possível carregar o uso de créditos do Builder.",
  "usage.estimatedBuilderCredits": "~{{amount}} créditos estimados",
  "usage.otherUsdSpend": "{{amount}} USD adicional",
  "usage.noBuilderCredits": "0 créditos do Builder",
  "usage.otherUnclassifiedSpend":
    "Gastos em USD adicionais ou não classificados",
  "usage.providerSpendDetail":
    "Uso do provedor ou chamadas antigas fora da cobrança do Builder",
  "usage.providerSpendToday":
    "Uso adicional ou não classificado hoje: {{amount}}",
  "usage.driverCreditsAndUsd": "Créditos do Builder / USD",
  "observability.insights.verdictSmooth": "Funcionando sem problemas",
  "observability.insights.verdictLook_one":
    "{{count}} coisa que vale a pena olhar",
  "observability.insights.verdictLook_other":
    "{{count}} coisas que valem a pena olhar",
  "observability.insights.verdictProblems_one": "{{count}} problema",
  "observability.insights.verdictProblems_other": "{{count}} problemas",
  "observability.insights.spentSummary_one":
    "{{amount}} gasto em {{count}} prompt nos últimos {{days}} dias.",
  "observability.insights.spentSummary_other":
    "{{amount}} gasto em {{count}} prompts nos últimos {{days}} dias.",
  "observability.insights.handledLabel": "Resolvido pelo Agent-Native:",
  "observability.insights.handledHeading": "Resolvido pelo Agent-Native",
  "observability.insights.handledParallel":
    "Executou {{count}} chamadas de ferramentas ao mesmo tempo, cerca de {{duration}} mais rápido do que uma por uma.",
  "observability.insights.handledRecovered_one":
    "Recuperou de {{count}} erro de ferramenta sem parar.",
  "observability.insights.handledRecovered_other":
    "Recuperou de {{count}} erros de ferramenta sem parar.",
  "observability.insights.avgPerPrompt": "Média por prompt",
  "observability.insights.completed": "Concluído",
  "observability.insights.completedDetail": "{{done}} dos últimos {{total}}",
  "observability.insights.completedRecovered_one":
    "{{done}} dos últimos {{total}}, após se recuperar de {{count}} erro de ferramenta",
  "observability.insights.completedRecovered_other":
    "{{done}} dos últimos {{total}}, após se recuperar de {{count}} erros de ferramenta",
  "observability.insights.typicalTime": "Tempo típico",
  "observability.insights.median": "mediana",
  "observability.insights.sampleNote":
    "A conclusão, o tempo típico, o que o Agent-Native resolveu e os achados usam os últimos {{shown}} de {{total}} prompts.",
  "observability.insights.changeSame": "igual ao período anterior",
  "observability.insights.changeUp":
    "↑ {{percent}}% em relação ao período anterior",
  "observability.insights.changeDown":
    "↓ {{percent}}% em relação ao período anterior",
  "observability.insights.kindProblem": "Problema",
  "observability.insights.kindSaving": "Pode economizar",
  "observability.insights.kindInfo": "Bom saber",
  "observability.insights.fixLabel": "Correção:",
  "observability.insights.openPrompt": "Abrir o prompt",
  "observability.insights.seePrompts_one": "Ver o {{count}} prompt",
  "observability.insights.seePrompts_other": "Ver os {{count}} prompts",
  "observability.insights.erroredTitle_one":
    "{{count}} prompt terminou com erro",
  "observability.insights.erroredTitle_other":
    "{{count}} prompts terminaram com erro",
  "observability.insights.erroredBody": "O agente parou antes de terminar.",
  "observability.insights.erroredFix":
    "Abra um prompt para ver a última coisa que ele fez antes de parar.",
  "observability.insights.toolFailedTitle_one":
    "A ferramenta {{tool}} falhou em {{count}} prompt",
  "observability.insights.toolFailedTitle_other":
    "A ferramenta {{tool}} falhou em {{count}} prompts",
  "observability.insights.toolFailedSaid": "Disse: “{{error}}”",
  "observability.insights.toolFailedGeneric": "A ferramenta retornou um erro.",
  "observability.insights.toolRecoveredAll":
    "O agente se recuperou e terminou todas as vezes.",
  "observability.insights.toolRecoveredSome":
    "O agente se recuperou e terminou em {{count}} delas.",
  "observability.insights.restartTitle":
    "Recomeçar custou cerca de {{amount}} ({{percent}}% do gasto)",
  "observability.insights.restartBody":
    "Em {{count}} dos últimos {{total}} prompts, o agente reenviou toda a conversa depois de {{reason}}, em vez de reaproveitar o que já tinha enviado.",
  "observability.insights.reasonToolLookup": "buscar novas ferramentas",
  "observability.insights.reasonPrefixChanged":
    "algo no início das instruções mudou",
  "observability.insights.fixToolLookup":
    "Pré-carregue as ferramentas que este app usa com initialToolNames para que a lista de ferramentas não mude durante todo o prompt.",
  "observability.insights.fixPrefixChanged":
    "Mantenha conteúdo que muda, como horários ou estado de cada etapa, fora do prompt do sistema.",
  "observability.insights.priciestTitle":
    "Um prompt usou {{percent}}% do gasto recente",
  "observability.insights.priciestBody_one":
    "“{{prompt}}” custou {{amount}} em {{count}} etapa.",
  "observability.insights.priciestBody_other":
    "“{{prompt}}” custou {{amount}} em {{count}} etapas.",
  "observability.insights.untitledPrompt": "Prompt sem título",
  "observability.insights.promptsHeading": "Prompts",
  "observability.insights.showing": "Mostrando {{count}}",
  "observability.insights.sortNewest": "Mais recentes",
  "observability.insights.sortCost": "Mais caros",
  "observability.insights.emptyPrompts":
    "Ainda não há prompts neste período. Eles aparecem aqui poucos segundos depois de terminar.",
  "observability.insights.promptNotSaved": "O texto do prompt não foi salvo",
  "observability.insights.ratedHelpful": "Avaliado como útil",
  "observability.insights.ratedUnhelpful": "Avaliado como não útil",
  "observability.insights.notRated": "Sem avaliação",
  "observability.insights.stoppedWithError": "Parou com erro",
  "observability.insights.detailsUnavailable":
    "Os detalhes das etapas não estão mais disponíveis",
  "observability.insights.answered": "Respondido",
  "observability.insights.finished": "Terminado",
  "observability.insights.startedOverShort": "recomeçou {{count}}×",
  "observability.insights.recoveredShort_one":
    "recuperou de {{count}} erro de ferramenta",
  "observability.insights.recoveredShort_other":
    "recuperou de {{count}} erros de ferramenta",
  "observability.insights.toolsFailedShort_one": "{{count}} ferramenta falhou",
  "observability.insights.toolsFailedShort_other":
    "{{count}} ferramentas falharam",
  "observability.insights.headerDuration": "em {{duration}}",
  "observability.insights.stepsCount_one": "{{count}} etapa",
  "observability.insights.stepsCount_other": "{{count}} etapas",
  "observability.insights.whatItDid": "O que ele fez:",
  "observability.insights.replyNotSaved":
    "O texto da resposta não foi salvo para este prompt.",
  "observability.insights.showAll": "Mostrar tudo",
  "observability.insights.showLess": "Mostrar menos",
  "observability.insights.moreTools": "+{{count}} mais",
  "observability.insights.failedSuffix": "falhou",
  "observability.insights.timesCount": "{{label}} ×{{count}}",
  "observability.insights.startedOverNote_one":
    "Recomeçou {{count}} vez depois de {{reason}}. Isso custou cerca de {{amount}} de {{total}}.",
  "observability.insights.startedOverNote_other":
    "Recomeçou {{count}} vezes depois de {{reason}}. Isso custou cerca de {{amount}} de {{total}}.",
  "observability.insights.toolFailedNote_one":
    "A ferramenta {{tool}} falhou {{count}} vez.",
  "observability.insights.toolFailedNote_other":
    "A ferramenta {{tool}} falhou {{count}} vezes.",
  "observability.insights.toolFailedRecoveredNote_one":
    "A ferramenta {{tool}} falhou {{count}} vez, mas o agente continuou e terminou.",
  "observability.insights.toolFailedRecoveredNote_other":
    "A ferramenta {{tool}} falhou {{count}} vezes, mas o agente continuou e terminou.",
  "observability.insights.showSteps_one": "Mostrar a {{count}} etapa",
  "observability.insights.showSteps_other": "Mostrar as {{count}} etapas",
  "observability.insights.hideSteps": "Ocultar etapas",
  "observability.insights.costDetails": "Detalhes de custo e verificações",
  "observability.insights.turnReply": "Escreveu a resposta",
  "observability.insights.turnThought": "Raciocinou",
  "observability.insights.startedOverTag": "recomeçou",
  "observability.insights.toolFailedTag": "ferramenta falhou",
  "observability.insights.turnContext":
    "Enviou {{tokens}} tokens de contexto, {{percent}}% reaproveitado de antes.",
  "observability.insights.turnExpired":
    "O contexto salvo tinha expirado após uma pausa, o que é esperado.",
  "observability.insights.turnOutput": "Escreveu {{tokens}} tokens.",
  "observability.insights.turnRestart":
    "Recomeçou depois de {{reason}}, cerca de {{amount}} mais do que reaproveitar.",
  "observability.insights.noCacheCompare":
    "A preços de tabela, reaproveitar o contexto anterior reduziu este prompt de {{noCache}} para {{estimated}}.",
  "observability.insights.partReused": "Contexto reaproveitado",
  "observability.insights.partSaved": "Salvo em cache",
  "observability.insights.partNew": "Contexto novo",
  "observability.insights.partOutput": "Escrito pelo modelo",
  "observability.insights.checksHeading": "Verificações automáticas",
  "observability.insights.checksNone": "Nenhuma foi registrada.",
  "observability.insights.checksGraded": "(avaliado por um modelo)",
  "observability.insights.checksNote":
    "As verificações do framework observam como a execução foi (erros, etapas, velocidade), não se o resultado foi bom.",
  "observability.insights.lookedForTools": "Buscou mais ferramentas",
  "observability.insights.prevPrompt": "Prompt anterior (K)",
  "observability.insights.nextPrompt": "Próximo prompt (J)",
  "observability.insights.toolVerb.add": "Adicionou {{object}}",
  "observability.insights.toolVerb.analyze": "Analisou {{object}}",
  "observability.insights.toolVerb.apply": "Aplicou {{object}}",
  "observability.insights.toolVerb.capture": "Capturou {{object}}",
  "observability.insights.toolVerb.check": "Verificou {{object}}",
  "observability.insights.toolVerb.connect": "Conectou {{object}}",
  "observability.insights.toolVerb.create": "Criou {{object}}",
  "observability.insights.toolVerb.delete": "Excluiu {{object}}",
  "observability.insights.toolVerb.duplicate": "Duplicou {{object}}",
  "observability.insights.toolVerb.edit": "Editou {{object}}",
  "observability.insights.toolVerb.export": "Exportou {{object}}",
  "observability.insights.toolVerb.fetch": "Obteve {{object}}",
  "observability.insights.toolVerb.find": "Encontrou {{object}}",
  "observability.insights.toolVerb.generate": "Gerou {{object}}",
  "observability.insights.toolVerb.index": "Indexou {{object}}",
  "observability.insights.toolVerb.insert": "Inseriu {{object}}",
  "observability.insights.toolVerb.list": "Listou {{object}}",
  "observability.insights.toolVerb.move": "Moveu {{object}}",
  "observability.insights.toolVerb.navigate": "Navegou {{object}}",
  "observability.insights.toolVerb.open": "Abriu {{object}}",
  "observability.insights.toolVerb.present": "Apresentou {{object}}",
  "observability.insights.toolVerb.propose": "Propôs {{object}}",
  "observability.insights.toolVerb.query": "Consultou {{object}}",
  "observability.insights.toolVerb.read": "Leu {{object}}",
  "observability.insights.toolVerb.remove": "Removeu {{object}}",
  "observability.insights.toolVerb.rename": "Renomeou {{object}}",
  "observability.insights.toolVerb.reply": "Respondeu a {{object}}",
  "observability.insights.toolVerb.resolve": "Resolveu {{object}}",
  "observability.insights.toolVerb.run": "Executou {{object}}",
  "observability.insights.toolVerb.save": "Salvou {{object}}",
  "observability.insights.toolVerb.search": "Pesquisou {{object}}",
  "observability.insights.toolVerb.send": "Enviou {{object}}",
  "observability.insights.toolVerb.set": "Definiu {{object}}",
  "observability.insights.toolVerb.take": "Tirou {{object}}",
  "observability.insights.toolVerb.update": "Atualizou {{object}}",
  "observability.insights.toolVerb.upload": "Carregou {{object}}",
  "observability.insights.toolVerb.view": "Visualizou {{object}}",
  "observability.insights.toolVerb.write": "Escreveu {{object}}",
  "observability.insights.verdictLook_many":
    "{{count}} coisas que valem a pena olhar",
  "observability.insights.verdictProblems_many": "{{count}} problemas",
  "observability.insights.spentSummary_many":
    "{{amount}} gasto em {{count}} prompts nos últimos {{days}} dias.",
  "observability.insights.handledRecovered_many":
    "Recuperou de {{count}} erros de ferramenta sem parar.",
  "observability.insights.completedRecovered_many":
    "{{done}} dos últimos {{total}}, após se recuperar de {{count}} erros de ferramenta",
  "observability.insights.seePrompts_many": "Ver os {{count}} prompts",
  "observability.insights.erroredTitle_many":
    "{{count}} prompts terminaram com erro",
  "observability.insights.toolFailedTitle_many":
    "A ferramenta {{tool}} falhou em {{count}} prompts",
  "observability.insights.priciestBody_many":
    "“{{prompt}}” custou {{amount}} em {{count}} etapas.",
  "observability.insights.recoveredShort_many":
    "recuperou de {{count}} erros de ferramenta",
  "observability.insights.toolsFailedShort_many":
    "{{count}} ferramentas falharam",
  "observability.insights.stepsCount_many": "{{count}} etapas",
  "observability.insights.startedOverNote_many":
    "Recomeçou {{count}} vezes depois de {{reason}}. Isso custou cerca de {{amount}} de {{total}}.",
  "observability.insights.toolFailedNote_many":
    "A ferramenta {{tool}} falhou {{count}} vezes.",
  "observability.insights.toolFailedRecoveredNote_many":
    "A ferramenta {{tool}} falhou {{count}} vezes, mas o agente continuou e terminou.",
  "observability.insights.showSteps_many": "Mostrar as {{count}} etapas",
  "billing.builderCreditLimitTitle": "Seus créditos do Builder acabaram",
  "billing.builderCreditLimitEmailBody":
    "Uma solicitação de IA foi interrompida porque a conta conectada do Builder ficou sem créditos. Faça upgrade do seu plano do Builder para continuar.",
  "billing.builderCreditUpgrade": "Fazer upgrade do plano",
  "settings.usage.tabsLabel": "Visualizações de uso",
  "settings.usage.tabOverview": "Visão geral",
  "settings.usage.tabActivity": "Atividade",
  "settings.usage.rangeLabel": "Período",
  "settings.usage.range7": "Últimos 7 dias",
  "settings.usage.range30": "Últimos 30 dias",
  "settings.usage.range90": "Últimos 90 dias",
  "settings.usage.appFilterLabel": "App",
  "settings.usage.allApps": "Todos os apps",
  "settings.usage.unattributedApp": "Sem atribuição",
  "settings.usage.unclassifiedUsage": "Uso não classificado",
  "settings.usage.peopleFilterLabel": "Pessoas",
  "settings.usage.everyone": "Todos",
  "settings.usage.justYou": "Só você",
  "settings.usage.estimatedSpend": "Gasto estimado",
  "settings.usage.creditSpend": "Gasto em créditos do Builder.io",
  "settings.usage.yourEstimatedSpend": "Seu gasto estimado",
  "settings.usage.yourCreditSpend": "Seu gasto em créditos do Builder.io",
  "settings.usage.calls": "Chamadas",
  "settings.usage.chatgptPlanUsage": "Uso do plano do ChatGPT",
  "settings.usage.tokens": "Tokens",
  "settings.usage.activePeople": "Pessoas ativas",
  "settings.usage.history": "Histórico de uso",
  "settings.usage.historyDimensionLabel": "Agrupar histórico de uso",
  "settings.usage.byFeature": "Por recurso",
  "settings.usage.byApp": "Por app",
  "settings.usage.byModel": "Por modelo",
  "settings.usage.bySurface": "Por superfície",
  "settings.usage.historyChartLabel": "Uso diário",
  "settings.usage.noUsage": "Nenhum uso neste período.",
  "settings.usage.total": "Total",
  "settings.usage.featureChat": "Chat",
  "settings.usage.featureSubAgents": "Subagentes",
  "settings.usage.featureAutomations": "Automações",
  "settings.usage.other": "Outros",
  "settings.usage.unknownModel": "Modelo desconhecido",
  "settings.usage.surfaceApp": "No app",
  "settings.usage.topChats": "Principais chats",
  "settings.usage.untitledChat": "Chat sem título",
  "settings.usage.titleUnavailable": "Não foi possível carregar o título",
  "settings.usage.showAll": "Mostrar tudo",
  "settings.usage.showLess": "Mostrar menos",
  "settings.usage.topPeople": "Principais pessoas",
  "settings.usage.you": "Você",
  "settings.usage.toolCalls": "Chamadas de ferramentas",
  "settings.usage.toolCallsChartLabel": "Chamadas de ferramentas por dia",
  "settings.usage.noToolCalls": "Nenhuma chamada de ferramenta neste período.",
  "settings.usage.toolCallsUnavailable":
    "Não foi possível carregar as chamadas de ferramentas.",
  "settings.usage.modelCalls": "Chamadas ao modelo",
  "settings.usage.modelCallsDimensionLabel": "Agrupar chamadas ao modelo",
  "settings.usage.modelCallsChartLabel": "Chamadas ao modelo por dia",
  "settings.usage.noModelCalls": "Nenhuma chamada ao modelo neste período.",
  "settings.usage.recentPrompts": "Prompts recentes",
  "settings.usage.promptNotCaptured": "Prompt não registrado",
  "settings.usage.promptUnavailable": "Não foi possível carregar o prompt",
  "settings.usage.loadError": "Não foi possível carregar o uso.",
  "settings.usage.yourAlerts": "Seus alertas",
  "settings.usage.alertsLoadError": "Não foi possível carregar os alertas.",
  "settings.usage.alertDailySpend": "Gasto diário",
  "settings.usage.alertMonthlySpend": "Gasto mensal",
  "settings.usage.alertDailyTokens": "Tokens diários",
  "settings.usage.alertMonthlyTokens": "Tokens mensais",
  "settings.usage.alertOnTrack": "Dentro do limite",
  "settings.usage.alertOverLimit": "Acima do limite",
  "settings.usage.alertDismissed": "Dispensado",
  "settings.usage.alertOff": "Desativado",
  "settings.usage.alertProgressDay": "{{current}} de {{limit}} hoje",
  "settings.usage.alertProgressMonth": "{{current}} de {{limit}} neste mês",
  "settings.usage.alertChannelsBoth": "No app e por e-mail",
  "settings.usage.alertChannelInApp": "No app",
  "settings.usage.alertChannelEmail": "E-mail",
  "settings.usage.alertDefault": "Padrão",
  "settings.usage.alertEdit": "Editar",
  "settings.usage.alertDialogTitle": "Alerta de {{name}}",
  "settings.usage.alertThreshold": "Me avisar ao atingir",
  "settings.usage.alertHintDayAll": "Por dia, em todos os apps.",
  "settings.usage.alertHintMonthAll": "Por mês, em todos os apps.",
  "settings.usage.alertHintDayApp": "Por dia, em {{app}}.",
  "settings.usage.alertHintMonthApp": "Por mês, em {{app}}.",
  "settings.usage.alertNotify": "Avisar por",
  "settings.usage.alertEnabled": "Alerta ativado",
  "settings.usage.alertReset": "Restaurar padrão",
  "settings.usage.alertInvalidLimit": "Informe um valor maior que zero.",
  "settings.usage.alertNoChannel": "Escolha pelo menos uma forma de aviso.",
  "settings.usage.alertSaveError": "Não foi possível salvar o alerta.",
  "settings.usage.unitUsd": "USD",
  "settings.usage.unitCredits": "créditos",
  "settings.usage.unitTokens": "tokens",
  "settings.usage.creditAmount_one": "{{amount}} crédito",
  "settings.usage.creditAmount_many": "{{amount}} créditos",
  "settings.usage.creditAmount_other": "{{amount}} créditos",
  "settings.usage.tokenAmount_one": "{{amount}} token",
  "settings.usage.tokenAmount_many": "{{amount}} tokens",
  "settings.usage.tokenAmount_other": "{{amount}} tokens",
  "settings.storage.provider": "Provedor",
  "settings.storage.providerOther": "Outro compatível com S3",
  "settings.storage.endpoint": "URL do endpoint",
  "settings.storage.bucket": "Bucket",
  "settings.storage.accessKeyId": "ID da chave de acesso",
  "settings.storage.secretAccessKey": "Chave de acesso secreta",
  "settings.storage.region": "Região",
  "settings.storage.publicUrl": "URL pública",
  "settings.storage.optional": "Opcional",
  "settings.storage.saved": "Salva",
  "settings.storage.hintAws": "Use o endpoint da região do seu bucket.",
  "settings.storage.hintR2":
    "Você encontra nas configurações do seu bucket do R2.",
  "settings.storage.hintSupabase":
    "Você encontra nas configurações de Storage do seu projeto.",
  "settings.storage.hintOther":
    "MinIO, Backblaze B2, Wasabi e DigitalOcean Spaces também funcionam.",
  "settings.storage.save": "Salvar",
  "settings.storage.saving": "Salvando…",
  "settings.storage.cancel": "Cancelar",
  "settings.storage.clear": "Limpar credenciais",
  "settings.storage.clearing": "Limpando…",
  "settings.storage.clearTitle": "Limpar credenciais de armazenamento?",
  "settings.storage.clearBuilder":
    "Novos envios vão para o armazenamento do Builder.io.",
  "settings.storage.clearNoFallback":
    "Os envios falham até você configurar o armazenamento de novo.",
  "settings.storage.clearExisting":
    "Os arquivos existentes ficam em {{bucket}}.",
  "settings.storage.clearExistingGeneric":
    "Os arquivos existentes ficam no seu bucket.",
  "settings.storage.invalidUrl":
    "Use uma URL que comece com https:// ou http://.",
  "settings.storage.invalidBucket":
    "Nomes de bucket usam letras, números, pontos, hifens e sublinhados.",
  "settings.storage.savedNotice":
    "Armazenamento de arquivos salvo. Novos envios vão para {{bucket}}.",
  "settings.storage.cleared": "Credenciais de armazenamento limpas.",
  "settings.storage.clearedBuilder":
    "Credenciais de armazenamento limpas. Novos envios vão para o Builder.io.",
  "settings.storage.saveFailed":
    "Não foi possível salvar o armazenamento de arquivos.",
  "settings.storage.clearFailed":
    "Não foi possível limpar as credenciais de armazenamento.",
  "settings.timezoneLoadFailed": "Não foi possível carregar seu fuso horário.",
  "settings.storage.loadFailed":
    "Não foi possível carregar as configurações de armazenamento de arquivos.",
  "settings.storage.retry": "Tentar novamente",
  "settings.storage.unreadable":
    "Não foi possível verificar algumas configurações de armazenamento salvas. Tente novamente ou substitua os valores obrigatórios ilegíveis antes de salvar.",
  "settings.storage.unreadableField":
    "Não foi possível ler este valor salvo. Insira-o novamente.",
  "settings.storage.clearUnreadableField": "Limpar campo ilegível {{field}}",
  "settings.storage.unreadableFieldCleared":
    "Este valor salvo será removido ao salvar.",
  "settings.storage.adminOnly":
    "Somente proprietários e administradores da organização podem alterar o armazenamento de arquivos.",
  "settings.audit.action": "Ação",
  "settings.audit.agentVia": "Agente via {{protocol}}",
  "settings.audit.allApps": "Todos os apps",
  "settings.audit.app": "App",
  "settings.audit.approval": "Aprovação",
  "settings.audit.approvalAgentChat": "Aprovado no chat do agente",
  "settings.audit.approvalA2AReview":
    "Aprovado na página de revisão de ações do agente",
  "settings.audit.approvalMcpClient":
    "Aceito pelo cliente MCP (não verificado)",
  "settings.audit.approvalMcpReview":
    "Aprovado na página de revisão de ações do MCP",
  "settings.audit.approvalCliPrompt":
    "Aprovado no prompt da CLI (não verificado)",
  "settings.audit.approvalCliFlag":
    "Executado de novo com --approved (não verificado)",
  "settings.audit.changedBy": "Alterado por",
  "settings.audit.close": "Fechar",
  "settings.audit.empty": "Nenhuma alteração neste período.",
  "settings.audit.emptyDescription":
    "As alterações feitas por pessoas e pelo agente aparecem aqui.",
  "settings.audit.failed": "Falhou",
  "settings.audit.input": "Entrada",
  "settings.audit.inputLoadFailed": "Não foi possível carregar a entrada.",
  "settings.audit.last30Days": "Últimos 30 dias",
  "settings.audit.last7Days": "Últimos 7 dias",
  "settings.audit.last90Days": "Últimos 90 dias",
  "settings.audit.loadFailed": "Não foi possível carregar o log de auditoria.",
  "settings.audit.loading": "Carregando log de auditoria",
  "settings.audit.oauthClient": "Cliente OAuth",
  "settings.audit.onBehalfOf": "Em nome de",
  "settings.audit.range": "Período",
  "settings.audit.refused": "Recusado",
  "settings.audit.reportedClient": "Cliente autodeclarado",
  "settings.audit.result": "Resultado",
  "settings.audit.showMore": "Mostrar mais {{count}}",
  "settings.audit.succeeded": "Concluído",
  "settings.audit.system": "Sistema",
  "settings.audit.target": "Destino",
  "settings.audit.when": "Quando",
  "accountMenu.label": "Conta",
  "accountMenu.loading": "Carregando conta",
  "accountMenu.triggerLabel": "{{name}}, {{organization}}",
  "accountMenu.triggerLabelDemo":
    "{{name}}, {{organization}}, modo de demonstração",
  "accountMenu.personal": "Pessoal",
  "accountMenu.demoMode": "Modo de demonstração",
  "accountMenu.demoModeOn": "O modo de demonstração está ativado",
  "accountMenu.demoModeDescription":
    "E-mails exibidos e gráficos compatíveis são ajustados para apresentações. Sua conta e suas permissões não mudam.",
  "accountMenu.turnOffDemoMode": "Desativar o modo de demonstração",
  "accountMenu.invitations": "Convites",
  "accountMenu.joinYourTeam": "Entre na sua equipe",
  "accountMenu.join": "Entrar",
  "accountMenu.yourWorkspace": "Seu espaço de trabalho",
  "accountMenu.createOrganization": "Criar organização",
  "accountMenu.organizationName": "Nome da organização",
  "accountMenu.create": "Criar",
  "accountMenu.usage": "Uso",
  "accountMenu.getApps": "Obter apps e extensões",
  "accountMenu.back": "Voltar",
  "settingsOrg.general.organization": "Organização",
  "settingsOrg.general.name": "Nome",
  "settingsOrg.general.nameLocked":
    "Proprietários e administradores podem alterar o nome.",
  "settingsOrg.general.membership": "Associação",
  "settingsOrg.general.yourRole": "Sua função",
  "settingsOrg.general.deleteDescription":
    "Exclui permanentemente {{name}}, seus membros e seus dados.",
  "settingsOrg.members.removeTitle": "Remover {{name}}?",
  "settingsOrg.members.removeDescription":
    "A pessoa perde o acesso a {{org}}. O que pertence a ela passa para a pessoa que você escolher.",
  "settingsOrg.members.roleFor": "Função de {{name}}",
  "settingsOrg.members.moreActions": "Mais ações para {{name}}",
  "settingsOrg.members.removing": "Removendo…",
  "settingsOrg.members.groupsEmpty":
    "Agrupe membros para gerenciar o acesso aos apps em conjunto.",
  "settingsOrg.auth.signIn": "Login",
  "settingsOrg.auth.joining": "Entrada",
  "settingsOrg.auth.betweenApps": "Entre apps",
  "settingsOrg.auth.methodsEmailOnly": "E-mail e senha.",
  "settingsOrg.auth.methodsEmailAndOne": "E-mail e senha, e {{method}}.",
  "settingsOrg.auth.methodsEmailAndTwo":
    "E-mail e senha, {{first}} e {{second}}.",
  "settingsOrg.auth.emailPassword": "E-mail e senha",
  "settingsOrg.auth.emailPasswordNote": "Ativo em todas as implantações.",
  "settingsOrg.auth.methodConfigured":
    "Configurado no seu host com estas variáveis.",
  "settingsOrg.auth.methodNotConfigured":
    "Não configurado. Adicione estas variáveis no seu host e implante novamente.",
  "settingsOrg.auth.methodOn": "Ativado",
  "settingsOrg.auth.methodOff": "Desativado",
  "settingsOrg.auth.requireHint":
    "Para exigir um destes para todos em {{org}}, use Login da organização.",
  "settingsOrg.auth.view": "Ver",
  "settingsOrg.auth.close": "Fechar",
  "settingsOrg.apps.access": "Acesso",
  "settingsOrg.apps.browse": "Explorar apps",
  "settingsOrg.apps.defaults": "Padrões",
  "settingsOrg.search.domainAutoJoin":
    "Entrada automática por domínio de e-mail",
  "settingsOrg.search.roles": "Funções dos membros",
  "settingsOrg.learnMore": "Saiba mais",
  "settingsOrg.moreInformation": "Mais informações",
  "settingsOrg.general.workspaceUrl": "URL do espaço de trabalho",
  "settingsOrg.general.workspaceUrlDescription":
    "Conecte o diretório de apps desta organização entre implantações.",
  "settingsOrg.general.workspaceUrlHelp":
    "Outras implantações usam esta URL para descobrir apps do espaço de trabalho. Os membros não são redirecionados automaticamente.",
  "settingsOrg.general.editWorkspaceUrl": "Editar URL do espaço de trabalho",
  "settingsOrg.general.removeWorkspaceUrl": "Remover URL do espaço de trabalho",
  "settingsOrg.general.setWorkspaceUrl": "Definir URL",
  "settingsOrg.auth.domainDescription":
    "Adicione automaticamente pessoas com um e-mail @{{domain}}.",
  "settingsOrg.auth.domainDescriptionNoDomain":
    "Adicione automaticamente pessoas com o domínio do seu e-mail de trabalho.",
  "settingsOrg.auth.domainHelp":
    "Quem se cadastrar com um e-mail deste domínio entra na organização. Só é possível usar o seu próprio domínio de e-mail, e provedores de e-mail gratuitos não são permitidos.",
  "settingsOrg.auth.editDomain": "Editar domínio",
  "settingsOrg.auth.removeDomain": "Remover domínio",
  "settingsOrg.auth.sharedSecret": "Segredo compartilhado",
  "settingsOrg.auth.sharedSecretSet":
    "Definido. Permite que os apps deste espaço de trabalho verifiquem uns aos outros.",
  "settingsOrg.auth.sharedSecretNotSet":
    "Não definido. Permite que os apps deste espaço de trabalho verifiquem uns aos outros.",
  "settingsOrg.auth.memberDelegation":
    "Delegação de identidade de membros da organização",
  "settingsOrg.auth.memberDelegationHelp":
    "Apps conectados que tenham este segredo compartilhado da organização podem declarar a identidade de qualquer membro atual ao chamar este app. Este app verifica a lista de membros em tempo real e limita o acesso delegado à organização às permissões do nível de membro.",
  "settingsOrg.auth.secretNotSetValue": "Não definido",
  "settingsOrg.auth.manage": "Gerenciar",
  "settingsOrg.auth.reveal": "Mostrar",
  "settingsOrg.auth.hide": "Ocultar",
  "settingsOrg.auth.regenerate": "Gerar novamente",
  "settingsOrg.auth.syncToApps": "Sincronizar com os apps",
  "settingsOrg.auth.pasteSecret": "Colar segredo",
  "settingsOrg.auth.pasteSecretLabel": "Cole um segredo compartilhado",
  "settingsOrg.auth.syncing": "Sincronizando com os apps…",
  "settingsOrg.auth.syncErrorStatus": "HTTP {{status}}",
  "settingsOrg.invite.emails": "Endereços de e-mail",
  "settingsOrg.invite.emailPlaceholder": "nome@empresa.com.br",
  "settingsOrg.invite.note":
    "Cada pessoa entra com este e-mail exato para aceitar.",
  "settingsOrg.invite.noteNoEmail":
    "Os convites não serão enviados por e-mail, então peça para cada pessoa entrar com este e-mail exato.",
  "settingsOrg.invite.role": "Função",
  "settingsOrg.invite.member": "Membro",
  "settingsOrg.invite.admin": "Administrador",
  "settingsOrg.invite.ownerOnlyAdmin":
    "Somente o proprietário da organização pode convidar administradores.",
  "settingsOrg.invite.removeRow": "Remover",
  "settingsOrg.invite.addAnother": "Adicionar outro",
  "settingsOrg.invite.pasteMany": "Colar vários",
  "settingsOrg.invite.importCsv": "Importar CSV",
  "settingsOrg.invite.pasteLabel":
    "Cole e-mails separados por vírgulas, espaços ou quebras de linha.",
  "settingsOrg.invite.addAsMembers": "Adicionar como membros",
  "settingsOrg.invite.addAsAdmins": "Adicionar como administradores",
  "settingsOrg.invite.add": "Adicionar",
  "settingsOrg.invite.send": "Enviar convites",
  "settingsOrg.invite.sending": "Enviando…",
  "settingsOrg.invite.invalidEmail": "Digite um endereço de e-mail completo.",
  "settingsOrg.invite.csvNoEmails":
    "Nenhum e-mail válido encontrado neste CSV.",
  "settingsOrg.auth.synced_one": "Sincronizado com {{count}} app.",
  "settingsOrg.auth.synced_many": "Sincronizado com {{count}} apps.",
  "settingsOrg.auth.synced_other": "Sincronizado com {{count}} apps.",
  "settingsOrg.auth.syncedPartial_one":
    "Sincronizado com {{succeeded}} de {{count}} app. {{failed}} com falha.",
  "settingsOrg.auth.syncedPartial_many":
    "Sincronizado com {{succeeded}} de {{count}} apps. {{failed}} com falha.",
  "settingsOrg.auth.syncedPartial_other":
    "Sincronizado com {{succeeded}} de {{count}} apps. {{failed}} com falha.",
  "settingsOrg.invite.sent_one": "{{count}} convite enviado.",
  "settingsOrg.invite.sent_many": "{{count}} convites enviados.",
  "settingsOrg.invite.sent_other": "{{count}} convites enviados.",
  "settingsOrg.invite.saved_one":
    "{{count}} convite salvo. A pessoa vai vê-lo ao entrar.",
  "settingsOrg.invite.saved_many":
    "{{count}} convites salvos. As pessoas vão vê-los ao entrar.",
  "settingsOrg.invite.saved_other":
    "{{count}} convites salvos. As pessoas vão vê-los ao entrar.",
  "settingsShell.account.addPassword": "Adicionar senha",
  "settingsShell.account.authenticatorCode": "Código do autenticador",
  "settingsShell.account.change": "Alterar",
  "settingsShell.account.changeEmail": "Alterar e-mail",
  "settingsShell.account.changePassword": "Alterar senha",
  "settingsShell.account.confirmPassword": "Confirmar nova senha",
  "settingsShell.account.currentPassword": "Senha atual",
  "settingsShell.account.deletionDialogDescription":
    "Isso envia uma solicitação de exclusão a um administrador. Seus dados permanecem até que ele a analise.",
  "settingsShell.account.done": "Concluído",
  "settingsShell.account.email": "E-mail",
  "settingsShell.account.emailChangeError":
    "Não foi possível enviar a confirmação.",
  "settingsShell.account.emailChangeSent":
    "Confira seu e-mail para ver como confirmar esta alteração.",
  "settingsShell.account.languageAndRegion": "Idioma e região",
  "settingsShell.account.languageDescription":
    "Vale para todos os seus dispositivos.",
  "settingsShell.account.appearance": "Aparência",
  "settingsShell.account.theme": "Tema",
  "settingsShell.account.themeSystem": "Sistema",
  "settingsShell.account.themeLight": "Claro",
  "settingsShell.account.themeDark": "Escuro",
  "settingsShell.account.themeFamily": "Família do tema",
  "settingsShell.account.themeFamilyAgentNative": "Agent-Native",
  "settingsShell.account.themeFamilyOriginal": "Cores originais do app",
  "settingsShell.account.themeFamilySaveError":
    "Não foi possível atualizar o tema. Tente novamente.",
  "settingsShell.account.manage": "Gerenciar",
  "settingsShell.account.name": "Nome",
  "settingsShell.account.nameDescription":
    "Usado para se referir a você nos apps Agent-Native.",
  "settingsShell.account.namePlaceholder": "Seu nome",
  "settingsShell.account.nameSaveError": "Não foi possível atualizar seu nome.",
  "settingsShell.account.nameSaved": "Nome atualizado",
  "settingsShell.account.newEmail": "Novo e-mail",
  "settingsShell.account.newPassword": "Nova senha",
  "settingsShell.account.password": "Senha",
  "settingsShell.account.passwordDescription":
    "Adicione uma senha para ter outra forma de entrar na sua conta.",
  "settingsShell.account.passwordLoadError":
    "Não foi possível carregar seus métodos de login.",
  "settingsShell.account.passwordMinLength":
    "Escolha uma senha com pelo menos {{count}} caracteres.",
  "settingsShell.account.passwordMismatch": "As senhas não coincidem.",
  "settingsShell.account.passwordSaveError":
    "Não foi possível atualizar a senha.",
  "settingsShell.account.passwordSaved": "Senha atualizada",
  "settingsShell.account.photoError": "Não foi possível atualizar a foto.",
  "settingsShell.account.photoUpdated": "Foto atualizada",
  "settingsShell.account.photoRemoved": "Foto removida",
  "settingsShell.account.removePhoto": "Remover foto",
  "settingsShell.account.emailDeliveryUnavailable":
    "O envio de e-mail não está configurado aqui",
  "settingsShell.account.profilePhoto": "Foto do perfil",
  "settingsShell.account.requestCopyDescription":
    "Um administrador verifica sua identidade e dá retorno.",
  "settingsShell.account.requestCopyLabel":
    "Solicitar uma cópia dos seus dados",
  "settingsShell.account.requestDeletionDescription":
    "Seus dados permanecem até que um administrador conclua a solicitação.",
  "settingsShell.account.requestDeletionLabel": "Solicitar exclusão dos dados",
  "settingsShell.account.savePassword": "Salvar senha",
  "settingsShell.account.sendConfirmation": "Enviar confirmação",
  "settingsShell.account.sending": "Enviando...",
  "settingsShell.account.setUpTwoFactor": "Configurar dois fatores",
  "settingsShell.account.settingUp": "Configurando...",
  "settingsShell.account.signIn": "Login",
  "settingsShell.account.timezone": "Fuso horário",
  "settingsShell.account.timezoneDescription":
    "Usado para carimbos de data e hora e automações agendadas.",
  "settingsShell.account.turnOffTwoFactor": "Desativar dois fatores",
  "settingsShell.account.turningOff": "Desativando...",
  "settingsShell.account.twoFactor": "Autenticação de dois fatores",
  "settingsShell.account.twoFactorBackupCodes":
    "Guarde estes códigos de backup em um lugar seguro. Cada um pode ser usado uma vez se você perder o acesso ao seu autenticador.",
  "settingsShell.account.twoFactorCodeError":
    "Digite o código de seis dígitos do seu app autenticador.",
  "settingsShell.account.twoFactorDescription":
    "Use um app autenticador para adicionar uma segunda etapa de login à sua conta.",
  "settingsShell.account.twoFactorDisableError":
    "Não foi possível desativar a autenticação de dois fatores.",
  "settingsShell.account.twoFactorEnabled":
    "A autenticação de dois fatores está ativada.",
  "settingsShell.account.twoFactorLoadError":
    "Não foi possível carregar as configurações de dois fatores.",
  "settingsShell.account.twoFactorQrLabel":
    "Código QR de configuração de dois fatores",
  "settingsShell.account.twoFactorSaved":
    "Autenticação de dois fatores ativada",
  "settingsShell.account.twoFactorScan":
    "Escaneie este código QR com seu app autenticador e digite o código exibido.",
  "settingsShell.account.twoFactorSetupError":
    "Não foi possível atualizar as configurações de dois fatores.",
  "settingsShell.account.twoFactorSetupTitle":
    "Configurar a autenticação de dois fatores",
  "settingsShell.account.uploading": "Enviando...",
  "settingsShell.account.verifyAndEnable": "Verificar e ativar",
  "settingsShell.account.verifying": "Verificando...",
  "settingsShell.account.voiceBatch": "Em lote",
  "settingsShell.account.voiceDescription":
    "Escolha como a entrada de voz é transcrita.",
  "settingsShell.account.voiceGoogleRealtime": "Google em tempo real",
  "settingsShell.account.voiceInput": "Entrada de voz",
  "settingsShell.account.voiceLoadError":
    "Não foi possível carregar sua configuração de transcrição de voz.",
  "settingsShell.account.voiceMacNative": "Nativo do Mac",
  "settingsShell.account.voiceSaveError":
    "Não foi possível salvar sua configuração de transcrição de voz.",
  "settingsShell.account.yourData": "Seus dados",
  "settingsShell.appFallbackName": "Aplicativo",
  "settingsShell.appGroup.adminOnly":
    "Somente proprietários e administradores podem alterar isso",
  "settingsShell.appGroup.automationsCreateTitle":
    "O que deve acontecer, e quando?",
  "settingsShell.appGroup.defaultModel": "Modelo padrão",
  "settingsShell.appGroup.defaultModelDescription":
    "Usado em novos chats com o agente em {{app}}. O padrão é {{model}}.",
  "settingsShell.appGroup.defaultModelDescriptionUnset":
    "Usado em novos chats com o agente em {{app}}.",
  "settingsShell.appGroup.defaultModelLoadError":
    "Não foi possível carregar o modelo padrão.",
  "settingsShell.appGroup.defaultModelSaveError":
    "Não foi possível salvar o modelo padrão. Tente novamente.",
  "settingsShell.appGroup.demoMode": "Modo de demonstração",
  "settingsShell.appGroup.demoModeDescription":
    "Use dados de exemplo neste navegador para apresentações.",
  "settingsShell.appGroup.labsFootnote":
    "Esses recursos novos e instáveis podem ter bugs.",
  "settingsShell.appGroup.labsHostDecided":
    "Isso já está definido para você, então não pode ser alterado aqui.",
  "settingsShell.appGroup.labsLoadError":
    "Não foi possível carregar seus Labs.",
  "settingsShell.appGroup.labsReadError":
    "Não foi possível ler esta escolha salva. Escolha Ativado ou Desativado para defini-la novamente.",
  "settingsShell.appGroup.labsSaveError":
    "Não foi possível alterar {{lab}}. Tente novamente.",
  "settingsShell.appGroup.labsShowAll": "Mostrar todos os recursos do Labs",
  "settingsShell.appGroup.labsUseDefault": "Usar o padrão",
  "settingsShell.appGroup.mcpAbout":
    "Conecte {{app}} ao Claude, ao ChatGPT, ao Cursor ou a qualquer app de IA compatível com MCP. Esse app poderá trabalhar em {{app}} por você. Ele só vê o que você pode ver.",
  "settingsShell.appGroup.mcpFootnote":
    "Para as ferramentas que o próprio agente usa, consulte {{integrations}}.",
  "settingsShell.appGroup.newAutomation": "Nova automação",
  "settingsShell.appGroup.retry": "Tentar novamente",
  "settingsShell.appGroup.thisBrowser": "Este navegador",
  "settingsShell.appGroup.useDefault": "Usar o padrão",
  "settingsShell.appGroup.whatsNewChip":
    "Atualizações de {{app}}. Cada app tem seu próprio registro de alterações.",
  "settingsShell.appGroup.whatsNewEmpty": "Ainda não há atualizações.",
  "settingsShell.appGroup.whatsNewShowFewer": "Mostrar menos atualizações",
  "settingsShell.appGroup.whatsNewViewAll": "Ver todas as atualizações",
  "settingsShell.backToApp": "Voltar para {{app}}",
  "settingsShell.breadcrumbLabel": "Trilha de navegação",
  "settingsShell.builder.connect": "Usar Builder.io",
  "settingsShell.builder.connected": "Conectado",
  "settingsShell.builder.connectedTo": "Conectado · {{space}}",
  "settingsShell.builder.connection": "Conexão",
  "settingsShell.builder.disconnect": "Desconectar",
  "settingsShell.builder.disconnecting": "Desconectando…",
  "settingsShell.builder.disconnectBody":
    "Isso afeta todas as pessoas de {{org}} que não conectaram a própria conta.",
  "settingsShell.builder.disconnectFailed":
    "Não foi possível desconectar o Builder.io.",
  "settingsShell.builder.disconnectTitle": "Desconectar o Builder.io?",
  "settingsShell.builder.grantsFailed":
    "O status da conexão está indisponível. Tente novamente para verificar.",
  "settingsShell.builder.setupStartFailed":
    "Não foi possível iniciar a configuração do Builder.io. Atualize esta página e tente novamente.",
  "settingsShell.builder.setupHostFailed":
    "Não foi possível abrir o Builder deste host de chat. Abra este app em uma guia do navegador e tente a configuração do Builder.io novamente (plano gratuito disponível).",
  "settingsShell.builder.setupFailed":
    "A configuração do Builder.io não foi concluída. Tente novamente ou use suas próprias chaves.",
  "settingsShell.builder.loss.defaultStops":
    "Os chats param até você adicionar um provedor da organização.",
  "settingsShell.builder.loss.defaultSwitches":
    "O modelo padrão muda para {{next}}.",
  "settingsShell.builder.loss.modelPicker":
    "Os modelos do Builder.io saem do seletor de modelos.",
  "settingsShell.builder.loss.serviceStops":
    "Para até que outro provedor seja configurado.",
  "settingsShell.builder.loss.stops": "Para de funcionar.",
  "settingsShell.builder.loss.uploadsFail":
    "Os envios falham até você configurar o armazenamento.",
  "settingsShell.builder.manage": "Gerenciar",
  "settingsShell.builder.needsReconnect": "Precisa ser reconectado.",
  "settingsShell.builder.orgFallback": "sua organização",
  "settingsShell.builder.orgNotConnectedAdmin":
    "Não conectado. Use o Builder.io para habilitar o acesso de todas as pessoas em {{org}}.",
  "settingsShell.builder.orgNotConnectedMember":
    "Não conectado. Um proprietário ou administrador pode habilitar o Builder.io para todos.",
  "settingsShell.builder.organization": "Organização",
  "settingsShell.builder.personal": "Pessoal",
  "settingsShell.builder.personalConnected": "Conectado. Só você usa.",
  "settingsShell.builder.personalConnectedOverOrg":
    "Conectado. Só você usa, em vez da conexão da organização.",
  "settingsShell.builder.personalConnectedTo":
    "Conectado · {{space}}. Só você usa.",
  "settingsShell.builder.personalConnectedToOverOrg":
    "Conectado · {{space}}. Só você usa, em vez da conexão da organização.",
  "settingsShell.builder.personalNotConnected":
    "Use sua própria conta do Builder.io. Só você a usa.",
  "settingsShell.builder.personalRestricted":
    "Proprietários e administradores restringiram as chaves de API pessoais.",
  "settingsShell.builder.personalRestrictedUnused":
    "Não é usado enquanto as chaves de API pessoais estiverem restritas.",
  "settingsShell.builder.reconnect": "Reconectar",
  "settingsShell.builder.retry": "Tentar novamente",
  "settingsShell.builder.use.aiModel": "Modelo de IA",
  "settingsShell.builder.use.aiModelDefaultNote": "O modelo padrão, {{model}}.",
  "settingsShell.builder.use.aiModelNote":
    "Os modelos do Builder.io estão no seletor de modelos.",
  "settingsShell.builder.use.backgroundAgentsNote":
    "Faz alterações de código a partir da produção.",
  "settingsShell.builder.use.browserAutomationNote":
    "Permite que o agente use um navegador em produção.",
  "settingsShell.builder.use.designSystem": "Inteligência do design system",
  "settingsShell.builder.use.designSystemNote":
    "Mantém os slides e designs gerados alinhados à marca.",
  "settingsShell.builder.use.embeddings": "Embeddings",
  "settingsShell.builder.use.embeddingsNote": "Busca no Brain.",
  "settingsShell.builder.use.fileStorageNote":
    "Novos envios são armazenados no Builder.io.",
  "settingsShell.builder.use.images": "Geração de imagens",
  "settingsShell.builder.use.imagesNote": "Slides e Design.",
  "settingsShell.builder.use.voice": "Entrada de voz",
  "settingsShell.builder.use.voiceNote": "Ditado em todos os apps.",
  "settingsShell.builder.usedFor": "Usado para",
  "settingsShell.builder.usedForFootnote":
    "Escolha o que roda no Builder.io em {{link}}.",
  "settingsShell.builder.usedForLoadFailed":
    "Não foi possível verificar quais serviços rodam no Builder.io.",
  "settingsShell.builder.whatHappens": "O que acontece",
  "settingsShell.channels.about.discord":
    "Execute o agente com comandos de barra do Discord.",
  "settingsShell.channels.about.email":
    "Envie um e-mail ao agente, e ele responde na mesma conversa.",
  "settingsShell.channels.about.googleDocs":
    "Marque o agente em comentários do Google Docs para receber respostas.",
  "settingsShell.channels.about.microsoftTeams":
    "Mencione o agente no Microsoft Teams, e ele responde nessa conversa.",
  "settingsShell.channels.about.page":
    "Onde as pessoas podem enviar mensagens ao agente do {{app}}. O agente de cada app é configurado separadamente.",
  "settingsShell.channels.about.slack":
    "Mencione o agente com @ em uma thread ou mande uma mensagem direta, e ele responde nessa thread.",
  "settingsShell.channels.about.telegram":
    "Converse com seu agente por um bot do Telegram.",
  "settingsShell.channels.about.whatsapp":
    "Conecte seu agente ao WhatsApp Business.",
  "settingsShell.channels.action.manage": "Gerenciar",
  "settingsShell.channels.action.manageAria": "Gerenciar {{platform}}",
  "settingsShell.channels.action.setUp": "Configurar",
  "settingsShell.channels.action.setUpAria": "Configurar {{platform}}",
  "settingsShell.channels.action.view": "Ver",
  "settingsShell.channels.action.viewAria": "Ver {{platform}}",
  "settingsShell.channels.agentIn": "Agente no {{platform}}",
  "settingsShell.channels.connection": "Conexão",
  "settingsShell.channels.copyServiceAccountEmail":
    "Copiar e-mail da conta de serviço",
  "settingsShell.channels.copyWebhookUrl": "Copiar URL do webhook",
  "settingsShell.channels.credentials": "Credenciais",
  "settingsShell.channels.developerSite": "Site para desenvolvedores",
  "settingsShell.channels.documentation": "Documentação",
  "settingsShell.channels.empty": "Nenhum canal está disponível no {{app}}.",
  "settingsShell.channels.information": "Informações",
  "settingsShell.channels.loadFailed": "Não foi possível carregar os canais.",
  "settingsShell.channels.membersFootnote":
    "Apenas proprietários e admins podem configurar canais.",
  "settingsShell.channels.notFound":
    "Este canal não está disponível no {{app}}.",
  "settingsShell.channels.open": "Abrir",
  "settingsShell.channels.openDocs": "Abrir documentação",
  "settingsShell.channels.registerWebhook": "Registrar",
  "settingsShell.channels.removeCredentials.action": "Remover",
  "settingsShell.channels.removeCredentials.aria":
    "Remover as credenciais do {{platform}}",
  "settingsShell.channels.removeCredentials.body":
    "A remoção dessas credenciais do espaço de trabalho pode impedir que o agente responda a todos no {{platform}}, a menos que o ambiente de implantação também defina essas chaves.",
  "settingsShell.channels.removeCredentials.personalBody":
    "Isso remove apenas suas credenciais pessoais do {{platform}}. As credenciais de outras pessoas e do espaço de trabalho permanecem inalteradas.",
  "settingsShell.channels.removeCredentials.mixedBody":
    "Isso remove as credenciais salvas selecionadas do {{platform}}. As demais credenciais salvas permanecem inalteradas.",
  "settingsShell.channels.removeCredentials.confirm": "Remover",
  "settingsShell.channels.removeCredentials.failed":
    "Não foi possível remover as credenciais.",
  "settingsShell.channels.removeCredentials.removing": "Removendo…",
  "settingsShell.channels.removeCredentials.title":
    "Remover as credenciais do {{platform}}?",
  "settingsShell.channels.retry": "Tentar novamente",
  "settingsShell.channels.setup.unreadable":
    "Não foi possível ler uma credencial salva. Insira um valor substituto.",
  "settingsShell.channels.setup.personalCredentialOnly":
    "Isso substitui apenas sua credencial pessoal; as credenciais de outras pessoas permanecem iguais.",
  "settingsShell.channels.setup.repairUnavailable":
    "Esta credencial é gerenciada em outra área de configurações. Atualize-a lá antes de configurar este canal.",
  "settingsShell.channels.setup.configurationUnavailable":
    "Não foi possível ler algumas credenciais salvas do canal. Substitua-as antes de ativar este canal.",
  "settingsShell.channels.setup.addToEnvironment":
    "Adicione ao ambiente de implantação",
  "settingsShell.channels.setup.body":
    "Adicione estes valores a esta implantação e depois ative.",
  "settingsShell.channels.setup.close": "Fechar",
  "settingsShell.channels.setup.failed":
    "Não foi possível salvar as variáveis.",
  "settingsShell.channels.setup.optional": "Opcional",
  "settingsShell.channels.setup.replace": "Substituir",
  "settingsShell.channels.setup.replaceAria": "Substituir {{key}}",
  "settingsShell.channels.setup.repairInOwnerSettings":
    "Substitua esta credencial salva nas configurações da integração correspondente.",
  "settingsShell.channels.setup.save": "Salvar",
  "settingsShell.channels.setup.saveAndTurnOn": "Salvar e ativar",
  "settingsShell.channels.setup.saving": "Salvando…",
  "settingsShell.channels.setup.saved": "Salva",
  "settingsShell.channels.setup.savedElsewhere": "Salva fora de Canais",
  "settingsShell.channels.setup.setInEnvironment":
    "Definida no ambiente da implantação",
  "settingsShell.channels.setup.stillMissing":
    "Ainda faltam algumas variáveis obrigatórias.",
  "settingsShell.channels.setup.title": "Configurar {{platform}}",
  "settingsShell.channels.shareDocumentsWith": "Compartilhe os documentos com",
  "settingsShell.channels.state.notSetUp": "Não configurado",
  "settingsShell.channels.state.off": "Desativado",
  "settingsShell.channels.state.on": "Ativado",
  "settingsShell.channels.state.unavailable": "Indisponível",
  "settingsShell.channels.status": "Status",
  "settingsShell.channels.toggleFailed":
    "Não foi possível atualizar o {{platform}}.",
  "settingsShell.channels.turnOnAria": "Ativar {{platform}}",
  "settingsShell.channels.unavailable":
    "{{platform}} não está disponível no {{app}}.",
  "settingsShell.channels.webhookLocalOnly":
    "O {{platform}} não consegue acessar este endereço. Abra esta página pelo endereço HTTPS público do app para obter uma URL de webhook.",
  "settingsShell.channels.webhookRegistered": "Registrado",
  "settingsShell.channels.webhookRegistration": "Webhook",
  "settingsShell.channels.webhookUrl": "URL do webhook",
  "settingsShell.channels.category": "Categoria",
  "settingsShell.channels.developer": "Desenvolvedor",
  "settingsShell.channels.mentionAgent": "Mencionar o agente",
  "settingsShell.channels.rowDescription": "{{about}} {{state}}.",
  "settingsShell.channels.separately":
    "O agente de cada app é configurado separadamente.",
  "settingsShell.channels.setUpLocked":
    "Apenas proprietários e admins podem configurar isso",
  "settingsShell.integrationDetail.access.none":
    "É um servidor público, então não há nada em que entrar.",
  "settingsShell.integrationDetail.access.oauth":
    "O agente age com suas permissões do {{name}}, então só vê o que você pode ver.",
  "settingsShell.integrationDetail.access.token":
    "O agente usa o token de acesso que você adicionar, então vê o que esse token pode ver.",
  "settingsShell.integrationDetail.accessToken": "Token de acesso",
  "settingsShell.integrationDetail.addAccessToken": "Adicionar token de acesso",
  "settingsShell.integrationDetail.tokenCheckFailed":
    "Não foi possível verificar um token de acesso salvo.",
  "settingsShell.integrationDetail.tokenCheckRetry": "Tentar de novo",
  "settingsShell.integrationDetail.callout.adminNeeded":
    "Um admin precisa configurar isso",
  "settingsShell.integrationDetail.callout.adminNeededBody":
    "Peça a um proprietário ou admin de {{org}} para adicionar o ID do cliente e o segredo do {{name}}. Depois você pode conectar sua própria conta.",
  "settingsShell.integrationDetail.callout.beforeAnyone":
    "Antes que alguém possa se conectar",
  "settingsShell.integrationDetail.callout.beforeYouConnect":
    "Antes de se conectar",
  "settingsShell.integrationDetail.callout.token":
    "Conecta com um token de acesso",
  "settingsShell.integrationDetail.callout.unavailable": "Ainda não disponível",
  "settingsShell.integrationDetail.category": "Categoria",
  "settingsShell.integrationDetail.connected": "{{name}} conectado",
  "settingsShell.integrationDetail.copyServerUrl": "Copiar URL do servidor",
  "settingsShell.integrationDetail.developer": "Desenvolvedor",
  "settingsShell.integrationDetail.howToCreateToken": "Como criar um token",
  "settingsShell.integrationDetail.justMe": "Só eu",
  "settingsShell.integrationDetail.notFound":
    "Esta integração não está no catálogo.",
  "settingsShell.integrationDetail.notFoundTitle": "Não encontrado",
  "settingsShell.integrationDetail.prompt.amplitude.1":
    "Como os usuários ativos semanais evoluíram este mês?",
  "settingsShell.integrationDetail.prompt.amplitude.2":
    "Monte um funil do cadastro até a primeira gravação",
  "settingsShell.integrationDetail.prompt.amplitude.3":
    "Quais coortes têm a melhor retenção?",
  "settingsShell.integrationDetail.prompt.apollo.1":
    "Encontre líderes de design em startups série B",
  "settingsShell.integrationDetail.prompt.apollo.2":
    "Enriqueça esta lista de e-mails",
  "settingsShell.integrationDetail.prompt.apollo.3":
    "Adicione estes contatos à sequência do quarto trimestre",
  "settingsShell.integrationDetail.prompt.asana.1":
    "O que vence para mim esta semana?",
  "settingsShell.integrationDetail.prompt.asana.2":
    "Crie tarefas a partir dos itens de ação desta gravação",
  "settingsShell.integrationDetail.prompt.asana.3":
    "Quais projetos estão atrasados?",
  "settingsShell.integrationDetail.prompt.atlassian.1":
    "Crie um ticket no Jira com os itens de ação desta gravação",
  "settingsShell.integrationDetail.prompt.atlassian.2":
    "O que está bloqueando o lançamento do quarto trimestre?",
  "settingsShell.integrationDetail.prompt.atlassian.3":
    "Encontre a página do Confluence sobre onboarding",
  "settingsShell.integrationDetail.prompt.box.1":
    "Encontre o contrato assinado da Acme",
  "settingsShell.integrationDetail.prompt.box.2":
    "Compartilhe a pasta do relatório do terceiro trimestre com o financeiro",
  "settingsShell.integrationDetail.prompt.box.3":
    "O que mudou na pasta jurídica esta semana?",
  "settingsShell.integrationDetail.prompt.canva.1":
    "Crie um post para redes sociais com os destaques desta gravação",
  "settingsShell.integrationDetail.prompt.canva.2":
    "Encontre as cores do nosso brand kit",
  "settingsShell.integrationDetail.prompt.canva.3":
    "Exporte a apresentação mais recente como PDF",
  "settingsShell.integrationDetail.prompt.cloudflare.1":
    "Quais registros DNS apontam para {{host}}?",
  "settingsShell.integrationDetail.prompt.cloudflare.2":
    "Mostre os erros de Worker da última hora",
  "settingsShell.integrationDetail.prompt.cloudflare.3":
    "Limpe o cache desta URL",
  "settingsShell.integrationDetail.prompt.commonRoom.1":
    "Quais empresas estão mostrando sinais de compra?",
  "settingsShell.integrationDetail.prompt.commonRoom.2":
    "Quem da Acme está ativo na nossa comunidade?",
  "settingsShell.integrationDetail.prompt.commonRoom.3":
    "Resuma a atividade das nossas principais contas",
  "settingsShell.integrationDetail.prompt.context7.1":
    "Mostre a documentação atual do React Router sobre loaders",
  "settingsShell.integrationDetail.prompt.context7.2":
    "Como configuro migrações do Drizzle?",
  "settingsShell.integrationDetail.prompt.context7.3":
    "O que há de novo na versão mais recente do Tailwind?",
  "settingsShell.integrationDetail.prompt.exa.1":
    "Encontre artigos recentes sobre apps agent-native",
  "settingsShell.integrationDetail.prompt.exa.2":
    "Pesquise concorrentes do {{app}}",
  "settingsShell.integrationDetail.prompt.exa.3": "Busque e resuma esta página",
  "settingsShell.integrationDetail.prompt.figma.1":
    "Resuma os componentes deste arquivo do Figma",
  "settingsShell.integrationDetail.prompt.figma.2":
    "Liste as variáveis de cor do nosso design system",
  "settingsShell.integrationDetail.prompt.figma.3":
    "Descreva o layout deste frame",
  "settingsShell.integrationDetail.prompt.fullstory.1":
    "Mostre sessões em que as pessoas clicaram com raiva em Compartilhar",
  "settingsShell.integrationDetail.prompt.fullstory.2":
    "Resuma os pontos de atrito na página de preços",
  "settingsShell.integrationDetail.prompt.fullstory.3":
    "Onde as pessoas desistem no onboarding?",
  "settingsShell.integrationDetail.prompt.github.1":
    "Resuma os pull requests que aguardam minha revisão",
  "settingsShell.integrationDetail.prompt.github.2":
    "Encontre issues sobre prévias de links do Slack no agent-native",
  "settingsShell.integrationDetail.prompt.github.3":
    "O que mudou em packages/core esta semana?",
  "settingsShell.integrationDetail.prompt.gitlab.1":
    "Quais merge requests falharam na CI hoje?",
  "settingsShell.integrationDetail.prompt.gitlab.2":
    "Resuma as issues abertas com o rótulo bug",
  "settingsShell.integrationDetail.prompt.gitlab.3":
    "Quais pipelines foram os mais lentos esta semana?",
  "settingsShell.integrationDetail.prompt.gong.1":
    "Resuma minha última ligação com a Acme",
  "settingsShell.integrationDetail.prompt.gong.2":
    "Quais objeções surgiram este mês?",
  "settingsShell.integrationDetail.prompt.gong.3":
    "Quais deals mencionam preocupações com preço?",
  "settingsShell.integrationDetail.prompt.googleDocs.1":
    "@agent resuma os comentários deste documento",
  "settingsShell.integrationDetail.prompt.googleDocs.2":
    "@agent escreva um rascunho de resposta a este comentário",
  "settingsShell.integrationDetail.prompt.googleDocs.3":
    "@agent transforme estas notas em um checklist",
  "settingsShell.integrationDetail.prompt.grafana.1":
    "Mostre em gráfico a latência p95 da API no último dia",
  "settingsShell.integrationDetail.prompt.grafana.2":
    "Encontre logs de erro por volta das 14h",
  "settingsShell.integrationDetail.prompt.grafana.3":
    "Quais alertas dispararam esta semana?",
  "settingsShell.integrationDetail.prompt.granola.1":
    "O que decidimos na revisão de design de ontem?",
  "settingsShell.integrationDetail.prompt.granola.2":
    "Liste meus itens de ação em aberto das reuniões",
  "settingsShell.integrationDetail.prompt.granola.3":
    "Resuma minhas ligações com a Acme",
  "settingsShell.integrationDetail.prompt.hubspot.1":
    "Mova o deal da Acme para Closed won",
  "settingsShell.integrationDetail.prompt.hubspot.2":
    "Quais deals estão parados na negociação?",
  "settingsShell.integrationDetail.prompt.hubspot.3":
    "Registre esta ligação como nota no contato",
  "settingsShell.integrationDetail.prompt.intercom.1":
    "Resuma as conversas abertas de hoje",
  "settingsShell.integrationDetail.prompt.intercom.2":
    "Encontre artigos de ajuda sobre SSO",
  "settingsShell.integrationDetail.prompt.intercom.3":
    "O que os clientes mais perguntaram esta semana?",
  "settingsShell.integrationDetail.prompt.linear.1":
    "Crie uma issue para a prévia quebrada do Slack e atribua a mim",
  "settingsShell.integrationDetail.prompt.linear.2":
    "O que falta no ciclo atual?",
  "settingsShell.integrationDetail.prompt.linear.3":
    "Resuma os bugs relatados esta semana",
  "settingsShell.integrationDetail.prompt.monday.1":
    "O que está no quadro de design neste sprint?",
  "settingsShell.integrationDetail.prompt.monday.2": "Mova este item para Done",
  "settingsShell.integrationDetail.prompt.monday.3":
    "Quais itens estão atrasados?",
  "settingsShell.integrationDetail.prompt.neon.1":
    "Crie um branch da produção para testes",
  "settingsShell.integrationDetail.prompt.neon.2":
    "Mostre as consultas mais lentas desta semana",
  "settingsShell.integrationDetail.prompt.neon.3":
    "Qual o tamanho do banco de dados principal?",
  "settingsShell.integrationDetail.prompt.netlify.1":
    "Por que o último deploy falhou?",
  "settingsShell.integrationDetail.prompt.netlify.2":
    "Quais sites tiveram builds com falha esta semana?",
  "settingsShell.integrationDetail.prompt.netlify.3":
    "Volte para o deploy de produção anterior",
  "settingsShell.integrationDetail.prompt.notion.1":
    "Encontre nosso checklist de onboarding",
  "settingsShell.integrationDetail.prompt.notion.2":
    "Resuma as notas de reunião desta semana",
  "settingsShell.integrationDetail.prompt.notion.3":
    "Adicione estes itens de ação à wiki do time",
  "settingsShell.integrationDetail.prompt.paypal.1":
    "Liste as faturas vencidas",
  "settingsShell.integrationDetail.prompt.paypal.2":
    "Resuma as transações deste mês",
  "settingsShell.integrationDetail.prompt.paypal.3":
    "Crie uma fatura para a Acme",
  "settingsShell.integrationDetail.prompt.pylon.1":
    "Quais contas têm issues urgentes em aberto?",
  "settingsShell.integrationDetail.prompt.pylon.2":
    "Resuma o ticket mais recente da Acme",
  "settingsShell.integrationDetail.prompt.pylon.3":
    "Escreva um rascunho de resposta para esta issue",
  "settingsShell.integrationDetail.prompt.semgrep.1":
    "Analise packages/core em busca de problemas de segurança",
  "settingsShell.integrationDetail.prompt.semgrep.2":
    "Explique este achado e como corrigi-lo",
  "settingsShell.integrationDetail.prompt.semgrep.3":
    "Há segredos fixos no código deste repositório?",
  "settingsShell.integrationDetail.prompt.sentry.1":
    "Quais são os principais erros novos desde o deploy de ontem?",
  "settingsShell.integrationDetail.prompt.sentry.2":
    "Mostre o stack trace da falha mais frequente",
  "settingsShell.integrationDetail.prompt.sentry.3":
    "Qual release introduziu este erro?",
  "settingsShell.integrationDetail.prompt.sigma.1":
    "Encontre o dashboard de receita",
  "settingsShell.integrationDetail.prompt.sigma.2":
    "O que causou a mudança no MRR no mês passado?",
  "settingsShell.integrationDetail.prompt.sigma.3":
    "Explique as principais métricas deste workbook",
  "settingsShell.integrationDetail.prompt.slack.1":
    "Resuma o #design desta semana",
  "settingsShell.integrationDetail.prompt.slack.2":
    "Encontre a thread sobre a mudança de preço",
  "settingsShell.integrationDetail.prompt.slack.3":
    "O que a Camila disse sobre o lançamento?",
  "settingsShell.integrationDetail.prompt.stripe.1":
    "Quanta receita tivemos no mês passado?",
  "settingsShell.integrationDetail.prompt.stripe.2":
    "Encontre o cliente desta fatura",
  "settingsShell.integrationDetail.prompt.stripe.3":
    "Quais assinaturas não foram renovadas?",
  "settingsShell.integrationDetail.prompt.supabase.1":
    "Quantas pessoas se cadastraram esta semana?",
  "settingsShell.integrationDetail.prompt.supabase.2":
    "Mostre o esquema da tabela recordings",
  "settingsShell.integrationDetail.prompt.supabase.3":
    "Quais edge functions deram erro hoje?",
  "settingsShell.integrationDetail.prompt.telegram.1":
    "Resuma as gravações de hoje",
  "settingsShell.integrationDetail.prompt.telegram.2":
    "Me lembre da revisão das 15h",
  "settingsShell.integrationDetail.prompt.telegram.3":
    "Compartilhe o link da demo de ontem",
  "settingsShell.integrationDetail.prompt.vercel.1":
    "Por que o último deploy de prévia falhou?",
  "settingsShell.integrationDetail.prompt.vercel.2":
    "Mostre os logs do deployment de produção",
  "settingsShell.integrationDetail.prompt.vercel.3":
    "Quais domínios apontam para este projeto?",
  "settingsShell.integrationDetail.prompt.webflow.1":
    "Atualize o título da página de preços",
  "settingsShell.integrationDetail.prompt.webflow.2":
    "Liste os itens do CMS publicados esta semana",
  "settingsShell.integrationDetail.prompt.webflow.3":
    "Quais páginas estão sem meta description?",
  "settingsShell.integrationDetail.prompt.whatsapp.1":
    "O que tenho na agenda hoje?",
  "settingsShell.integrationDetail.prompt.whatsapp.2":
    "Resuma a gravação mais recente",
  "settingsShell.integrationDetail.prompt.whatsapp.3":
    "Me envie as notas da revisão de design",
  "settingsShell.integrationDetail.prompt.zapier.1":
    "Publique novas gravações em #design no Slack",
  "settingsShell.integrationDetail.prompt.zapier.2":
    "Adicione novos cadastros ao nosso CRM",
  "settingsShell.integrationDetail.prompt.zapier.3":
    "Quais Zaps você pode executar?",
  "settingsShell.integrationDetail.serverUrl": "URL do servidor",
  "settingsShell.integrationDetail.setUp": "Configurar",
  "settingsShell.integrationDetail.signIn": "Login",
  "settingsShell.integrationDetail.signInNone": "Nenhum",
  "settingsShell.integrationDetail.tokenHint.figma":
    "Crie um token de acesso pessoal no Figma e cole-o aqui.",
  "settingsShell.integrationDetail.tokenHint.github":
    "Crie um token de acesso pessoal no GitHub e cole-o aqui.",
  "settingsShell.integrationDetail.tokenHint.sentry":
    "Crie um token de autenticação de usuário no Sentry e cole-o aqui.",
  "settingsShell.integrationDetail.tokenHint.zapier":
    "Crie uma conexão no Zapier e cole aqui o token bearer dela.",
  "settingsShell.integrationDetail.tokenPlaceholder":
    "Cole seu token do {{name}}",
  "settingsShell.integrationDetail.who": "Quem pode usar",
  "settingsShell.integrationDetail.whoMember":
    "Apenas proprietários e admins podem compartilhar com {{org}}.",
  "settingsShell.integrationDetail.whoOrgOnly":
    "Conecta uma vez para todos em {{org}}.",
  "settingsShell.integrationDetail.whoPersonal":
    "Cada pessoa conecta a própria conta.",
  "settingsShell.integrationDetail.whoShared":
    "Uma conexão compartilhada permite que todos em {{org}} usem seu acesso.",
  "settingsShell.clearSearch": "Limpar pesquisa",
  "settingsShell.group.account": "Conta",
  "settingsShell.group.agent": "Agente",
  "settingsShell.group.connections": "Conexões",
  "settingsShell.group.organization": "Organização",
  "settingsShell.interfaceLanguage": "Idioma da interface",
  "settingsShell.integrations.addCustom": "Adicionar integração personalizada",
  "settingsShell.integrations.builderDescription":
    "Acesso a modelos, automação de navegador, armazenamento de arquivos e identidade do workspace. Plano gratuito disponível.",
  "settingsShell.integrations.builderStatusFailed":
    "O status da conexão está indisponível. Tente novamente para verificar.",
  "settingsShell.integrations.builderDetailsUnavailable":
    "Não foi possível ler alguns dados salvos da conta Builder.",
  "settingsShell.integrations.category.analytics": "Análise",
  "settingsShell.integrations.category.design": "Design",
  "settingsShell.integrations.category.engineering": "Engenharia",
  "settingsShell.integrations.category.finance": "Finanças",
  "settingsShell.integrations.category.other": "Outras",
  "settingsShell.integrations.category.productivity": "Produtividade",
  "settingsShell.integrations.category.sales": "Vendas",
  "settingsShell.integrations.category.support": "Suporte",
  "settingsShell.integrations.connectName": "Conectar {{name}}",
  "settingsShell.integrations.connectedEmptyDescription":
    "Conecte uma ferramenta abaixo e o agente poderá usá-la no chat.",
  "settingsShell.integrations.connectedEmptyTitle": "Nada conectado ainda",
  "settingsShell.integrations.footnote":
    "Estas são as ferramentas que o agente usa. Para usar o {{app}} no Claude, ChatGPT ou Cursor, veja {{link}}.",
  "settingsShell.integrations.moreActions": "Mais ações para {{name}}",
  "settingsShell.integrations.noResults":
    "Nenhuma integração corresponde. Tente outro nome.",
  "settingsShell.integrations.remove": "Remover",
  "settingsShell.integrations.removeFailed":
    "Não foi possível remover {{name}}.",
  "settingsShell.integrations.removePersonal":
    "O agente deixa de usar {{name}} para você.",
  "settingsShell.integrations.removeTitle": "Remover {{name}}?",
  "settingsShell.integrations.removeWorkspace":
    "O agente deixa de usar {{name}} para todos no workspace.",
  "settingsShell.integrations.removing": "Removendo…",
  "settingsShell.integrations.retry": "Tentar novamente",
  "settingsShell.integrations.seeMoreMany": "Ver {{first}}, {{second}} e mais",
  "settingsShell.integrations.seeMoreOne": "Ver {{first}}",
  "settingsShell.integrations.seeMoreTwo": "Ver {{first}} e {{second}}",
  "settingsShell.integrations.serversLoadFailed":
    "Não foi possível carregar suas integrações conectadas.",
  "settingsShell.learnings": "Aprendizados",
  "settingsShell.loading": "Carregando configurações",
  "settingsShell.navLabel": "Configurações",
  "settingsShell.noResults": "Nenhuma configuração correspondente",
  "settingsShell.openNav": "Abrir menu de configurações",
  "settingsShell.page.apiKeys": "Chaves de API",
  "settingsShell.page.appGeneral": "Geral",
  "settingsShell.page.approvals": "Aprovações",
  "settingsShell.page.apps": "Aplicativos",
  "settingsShell.page.audit": "Log de auditoria",
  "settingsShell.page.auth": "Autenticação",
  "settingsShell.page.automations": "Automações",
  "settingsShell.page.channels": "Canais",
  "settingsShell.page.creativeContext": "Contexto criativo",
  "settingsShell.page.files": "Arquivos",
  "settingsShell.page.infra": "Infraestrutura",
  "settingsShell.page.instructions": "Instruções",
  "settingsShell.page.integrations": "Integrações",
  "settingsShell.page.labs": "Labs",
  "settingsShell.page.mcp": "Servidor MCP",
  "settingsShell.page.members": "Membros",
  "settingsShell.page.memory": "Memória",
  "settingsShell.page.model": "Modelo",
  "settingsShell.page.notifications": "Notificações",
  "settingsShell.page.orgGeneral": "Geral",
  "settingsShell.page.preferences": "Preferências",
  "settingsShell.page.profile": "Perfil",
  "settingsShell.page.security": "Segurança",
  "settingsShell.page.skills": "Habilidades",
  "settingsShell.page.subAgents": "Subagentes",
  "settingsShell.page.usage": "Uso",
  "settingsShell.page.whatsNew": "Novidades",
  "settingsShell.pagePending": "Ainda não disponível",
  "settingsShell.resultsLabel": "Resultados da pesquisa nas configurações",
  "settingsShell.search.appDefaultModel": "Modelo padrão do app",
  "settingsShell.search.backgroundAgents": "Agentes em segundo plano",
  "settingsShell.search.browserAutomation": "Automação de navegador",
  "settingsShell.search.webSearch": "Pesquisa na Web",
  "settingsShell.search.connectedAgents": "Agentes conectados",
  "settingsShell.search.database": "Banco de dados",
  "settingsShell.search.defaultModel": "Modelo padrão",
  "settingsShell.search.demoMode": "Modo de demonstração",
  "settingsShell.search.email": "E-mail",
  "settingsShell.search.fileUploads": "Upload de arquivos e armazenamento",
  "settingsShell.search.hosting": "Hospedagem",
  "settingsShell.search.maxIterations": "Máximo de iterações",
  "settingsShell.search.signInMethods": "Métodos de login",
  "settingsShell.search.voiceTranscription": "Transcrição de voz",
  "settingsShell.searchPlaceholder": "Pesquisar configurações",
  "settingsShell.unread": "Novo",
  "settingsResources.personal": "Pessoal",
  "settingsResources.organization": "Organização",
  "settingsResources.fromDispatch": "Do Dispatch",
  "settingsResources.readOnly": "Somente leitura",
  "settingsResources.readOnlyHint":
    "Somente proprietários e administradores podem alterar isso",
  "settingsResources.editInDispatch": "Edite no Dispatch",
  "settingsResources.openDispatch": "Abrir Dispatch",
  "settingsResources.allApps": "Todos os apps",
  "settingsResources.allAppsHint":
    "O Dispatch compartilha isso com todos os apps",
  "settingsResources.dispatchEmpty": "Nada compartilhado do Dispatch",
  "settingsResources.loadFailed": "Não foi possível carregar estes recursos.",
  "settingsResources.moreActions": "Mais ações",
  "settingsResources.open": "Abrir",
  "settingsResources.download": "Baixar",
  "settingsResources.remove": "Remover",
  "settingsResources.removeTitle": "Remover {{name}}?",
  "settingsResources.removeFailed": "Não foi possível remover {{name}}.",
  "settingsResources.saveFailed": "Não foi possível salvar {{name}}.",
  "settingsResources.uploadFailed": "Não foi possível enviar {{name}}.",
  "settingsResources.cancel": "Cancelar",
  "settingsResources.save": "Salvar",
  "settingsResources.create": "Criar",
  "settingsResources.saving": "Salvando",
  "settingsResources.creating": "Criando",
  "settingsResources.removing": "Removendo",
  "settingsResources.instructions.empty":
    "Diga ao agente como trabalhar com você.",
  "settingsResources.instructions.emptyTitle": "Nenhuma instrução ainda",
  "settingsResources.instructions.orgEmpty":
    "Ainda não há instruções para {{org}}",
  "settingsResources.instructions.add": "Adicionar instruções",
  "settingsResources.instructions.fieldLabel":
    "Como o agente deve trabalhar com você?",
  "settingsResources.instructions.placeholder":
    "Responda de forma curta. Use unidades métricas.",
  "settingsResources.instructions.savedAs":
    "Salvo como AGENTS.md nos seus recursos pessoais.",
  "settingsResources.memory.empty":
    "O agente salva aqui o que aprende sobre você.",
  "settingsResources.memory.emptyTitle": "Nenhuma memória ainda",
  "settingsResources.memory.orgEmpty": "Ainda não há memórias compartilhadas",
  "settingsResources.memory.add": "Adicionar memória",
  "settingsResources.learnings.empty":
    "As correções que você dá ao agente são salvas como aprendizados.",
  "settingsResources.learnings.emptyTitle": "Nenhum aprendizado ainda",
  "settingsResources.learnings.add": "Adicionar aprendizado",
  "settingsResources.skills.empty":
    "Salve um fluxo de trabalho uma vez e o agente poderá reutilizá-lo.",
  "settingsResources.skills.emptyTitle": "Nenhuma habilidade ainda",
  "settingsResources.skills.orgEmpty":
    "Ainda não há habilidades compartilhadas",
  "settingsResources.skills.add": "Adicionar habilidade",
  "settingsResources.skills.personalHint": "Só você tem estas.",
  "settingsResources.skills.orgHint":
    "Compartilhadas com todas as pessoas em {{org}}. Seus botões valem só para você.",
  "settingsResources.skills.orgAdminHint":
    "Compartilhadas com todas as pessoas em {{org}}. Como você é admin, escolhe como cada uma começa para as pessoas.",
  "settingsResources.skills.dispatchHint":
    "O Dispatch é onde seu espaço de trabalho guarda as habilidades que todos os apps compartilham. Desativar uma aqui muda apenas {{app}}.",
  "settingsResources.skills.thisApp": "este app",
  "settingsResources.skills.forEveryone": "Para todos",
  "settingsResources.skills.forYou": "Para você",
  "settingsResources.skills.markRecommended": "Recomendada",
  "settingsResources.skills.markRecommendedHint":
    "Ativada a menos que alguém a desative.",
  "settingsResources.skills.markOptional": "Opcional",
  "settingsResources.skills.markOptionalHint":
    "Desativada a menos que alguém a ative.",
  "settingsResources.skills.markRequired": "Obrigatória",
  "settingsResources.skills.markRequiredHint":
    "Ativada para todos. Ninguém pode desativá-la nem usar a própria versão.",
  "settingsResources.skills.recommendedBy": "Recomendada por {{org}}",
  "settingsResources.skills.requiredBy": "Exigida por {{org}}",
  "settingsResources.skills.requiredHidesOwn":
    "Não usada: {{org}} exige que todos usem a versão compartilhada",
  "settingsResources.skills.optionalOff":
    "Opcional: desativada até você ativá-la",
  "settingsResources.skills.optionalOn": "Opcional: você a ativou",
  "settingsResources.skills.switchedOffOn": "Você a desativou em {{date}}",
  "settingsResources.skills.alwaysOn": "Sempre ativada",
  "settingsResources.skills.requiredLockHint":
    "Exigida por {{org}}, por isso está sempre ativada",
  "settingsResources.skills.dispatchClash":
    "O Dispatch também tem uma {{name}}. O agente usa esta e ignora a do Dispatch. Renomeie uma para usar as duas.",
  "settingsResources.skills.dispatchClashRequired":
    "A {{name}} do Dispatch é obrigatória, então o agente usa ela e ignora esta. Renomeie uma para usar as duas.",
  "settingsResources.skills.choicesLoadFailed":
    "Não foi possível carregar quais habilidades estão ativadas para você, então os interruptores estão ocultos. Recarregue a página para tentar de novo.",
  "settingsResources.skills.requireChecking": "Verificando quem isso afeta…",
  "settingsResources.skills.requireCountsFailed":
    "Não foi possível verificar quem isso afeta.",
  "settingsResources.skills.requireTitle": "Tornar {{name}} obrigatória?",
  "settingsResources.skills.makeRequired": "Tornar obrigatória",
  "settingsResources.skills.switchFailed":
    "Não foi possível salvar sua escolha para {{name}}.",
  "settingsResources.skills.markFailed":
    "Não foi possível mudar como {{name}} começa para as pessoas.",
  "settingsResources.skills.addForMe": "Adicionar para mim",
  "settingsResources.skills.addForEveryone": "Adicionar para todos",
  "settingsResources.skills.import.title": "Adicionar uma habilidade",
  "settingsResources.skills.import.intro":
    "Cole um link do GitHub ou o texto de uma habilidade, diga o que você quer ou solte os arquivos dela.",
  "settingsResources.skills.import.boxLabel":
    "Link do GitHub, texto da habilidade ou descrição",
  "settingsResources.skills.import.boxPlaceholder":
    "https://github.com/owner/repo, um SKILL.md ou o que a habilidade deve fazer",
  "settingsResources.skills.import.hintGithub":
    "Lista as habilidades deste link para você escolher.",
  "settingsResources.skills.import.hintSkill":
    "Mostra a habilidade antes de adicioná-la.",
  "settingsResources.skills.import.hintDescription":
    "O agente vai escrever uma habilidade a partir desta descrição.",
  "settingsResources.skills.import.dropHint":
    "Solte aqui uma pasta, um ZIP, um arquivo .skill do Claude ou um SKILL.md",
  "settingsResources.skills.import.chooseFiles": "Escolher arquivos",
  "settingsResources.skills.import.chooseFolder": "Escolher uma pasta",
  "settingsResources.skills.import.cancel": "Cancelar",
  "settingsResources.skills.import.findSkills": "Encontrar habilidades",
  "settingsResources.skills.import.preview": "Pré-visualizar",
  "settingsResources.skills.import.askAgent": "Pedir ao agente para escrever",
  "settingsResources.skills.import.yourFiles": "seus arquivos",
  "settingsResources.skills.import.pastedText": "o texto colado",
  "settingsResources.skills.import.found_one":
    "{{count}} habilidade encontrada em {{source}}.",
  "settingsResources.skills.import.found_many":
    "{{count}} habilidades encontradas em {{source}}.",
  "settingsResources.skills.import.found_other":
    "{{count}} habilidades encontradas em {{source}}.",
  "settingsResources.skills.import.noneFound":
    "Nenhuma habilidade encontrada em {{source}}. Uma habilidade é uma pasta com um arquivo SKILL.md.",
  "settingsResources.skills.import.listLabel": "Habilidades encontradas",
  "settingsResources.skills.import.files_one": "{{count}} arquivo",
  "settingsResources.skills.import.files_many": "{{count}} arquivos",
  "settingsResources.skills.import.files_other": "{{count}} arquivos",
  "settingsResources.skills.import.flagsIntro":
    "Leia as linhas sinalizadas antes de adicionar. Elas podem ser inofensivas, mas uma habilidade pode trazer instruções que você não escreveu.",
  "settingsResources.skills.import.flagHidden":
    "Caracteres ocultos em {{path}}, linha {{line}}",
  "settingsResources.skills.import.flagOverride":
    "Texto mandando o agente ignorar suas instruções em {{path}}, linha {{line}}",
  "settingsResources.skills.import.flagNetwork":
    "Um script que acessa a internet: {{path}}, linha {{line}}",
  "settingsResources.skills.import.skippedBinary_one":
    "{{count}} arquivo ignorado porque não é texto.",
  "settingsResources.skills.import.skippedBinary_many":
    "{{count}} arquivos ignorados porque não são texto.",
  "settingsResources.skills.import.skippedBinary_other":
    "{{count}} arquivos ignorados porque não são texto.",
  "settingsResources.skills.import.skippedOutside_one":
    "{{count}} arquivo ignorado fora de qualquer habilidade.",
  "settingsResources.skills.import.skippedOutside_many":
    "{{count}} arquivos ignorados fora de qualquer habilidade.",
  "settingsResources.skills.import.skippedOutside_other":
    "{{count}} arquivos ignorados fora de qualquer habilidade.",
  "settingsResources.skills.import.back": "Voltar",
  "settingsResources.skills.import.added": "{{name}} adicionada",
  "settingsResources.skills.import.addedMany_one":
    "{{count}} habilidade adicionada",
  "settingsResources.skills.import.addedMany_many":
    "{{count}} habilidades adicionadas",
  "settingsResources.skills.import.addedMany_other":
    "{{count}} habilidades adicionadas",
  "settingsResources.skills.import.empty": "Nenhum arquivo encontrado aí.",
  "settingsResources.skills.import.oneZip":
    "Adicione um arquivo ZIP ou .skill por vez.",
  "settingsResources.skills.import.readFailed":
    "Não foi possível ler {{name}}.",
  "settingsResources.skills.import.timedOut":
    "A leitura demorou demais. Tente de novo ou use o link da pasta de uma única habilidade.",
  "settingsResources.skills.import.tooManyFiles":
    "São {{files}} arquivos, acima do limite de 300.",
  "settingsResources.skills.import.tooLarge":
    "Esses arquivos somam {{size}}, acima do limite de 10 MB.",
  "settingsResources.skills.import.connectGithub": "Conectar o GitHub",
  "settingsResources.skills.flagged_one": "{{count}} alerta",
  "settingsResources.skills.flagged_many": "{{count}} alertas",
  "settingsResources.skills.flagged_other": "{{count}} alertas",
  "settingsResources.skills.flaggedHint":
    "Sinalizada ao ser adicionada. Confira estas linhas antes de confiar nela.",
  "settingsResources.skills.offFor_one":
    "Desativada para {{off}} de {{count}} pessoa",
  "settingsResources.skills.offFor_many":
    "Desativada para {{off}} de {{count}} pessoas",
  "settingsResources.skills.offFor_other":
    "Desativada para {{off}} de {{count}} pessoas",
  "settingsResources.skills.onFor_one":
    "Ativada para {{on}} de {{count}} pessoa",
  "settingsResources.skills.onFor_many":
    "Ativada para {{on}} de {{count}} pessoas",
  "settingsResources.skills.onFor_other":
    "Ativada para {{on}} de {{count}} pessoas",
  "settingsResources.skills.ownVersions_one":
    "{{count}} pessoa tem a própria versão",
  "settingsResources.skills.ownVersions_many":
    "{{count}} pessoas têm a própria versão",
  "settingsResources.skills.ownVersions_other":
    "{{count}} pessoas têm a própria versão",
  "settingsResources.skills.requireTurnsBackOn_one":
    "Ela volta a ser ativada para a {{count}} pessoa que a desativou.",
  "settingsResources.skills.requireTurnsBackOn_many":
    "Ela volta a ser ativada para as {{count}} pessoas que a desativaram.",
  "settingsResources.skills.requireTurnsBackOn_other":
    "Ela volta a ser ativada para as {{count}} pessoas que a desativaram.",
  "settingsResources.skills.requireTurnsOn_one":
    "Ela é ativada para a {{count}} pessoa que não a tinha ativado.",
  "settingsResources.skills.requireTurnsOn_many":
    "Ela é ativada para as {{count}} pessoas que não a tinham ativado.",
  "settingsResources.skills.requireTurnsOn_other":
    "Ela é ativada para as {{count}} pessoas que não a tinham ativado.",
  "settingsResources.skills.requireOwnVersions_one":
    "A {{count}} pessoa com a própria versão recebe o texto de {{org}} no lugar. A versão dela é mantida e volta se você mudar isso depois.",
  "settingsResources.skills.requireOwnVersions_many":
    "As {{count}} pessoas com a própria versão recebem o texto de {{org}} no lugar. As versões delas são mantidas e voltam se você mudar isso depois.",
  "settingsResources.skills.requireOwnVersions_other":
    "As {{count}} pessoas com a própria versão recebem o texto de {{org}} no lugar. As versões delas são mantidas e voltam se você mudar isso depois.",
  "settingsResources.skills.requireOwnVersionsDispatch_one":
    "A {{count}} pessoa com a própria versão recebe o texto de Dispatch no lugar. A versão dela é mantida e volta se você mudar isso depois.",
  "settingsResources.skills.requireOwnVersionsDispatch_many":
    "As {{count}} pessoas com a própria versão recebem o texto de Dispatch no lugar. As versões delas são mantidas e voltam se você mudar isso depois.",
  "settingsResources.skills.requireOwnVersionsDispatch_other":
    "As {{count}} pessoas com a própria versão recebem o texto de Dispatch no lugar. As versões delas são mantidas e voltam se você mudar isso depois.",
  "settingsResources.files.empty":
    "Adicione um arquivo para dar mais contexto ao seu agente.",
  "settingsResources.files.emptyTitle": "Nenhum arquivo ainda",
  "settingsResources.files.orgEmpty": "Ainda não há arquivos compartilhados",
  "settingsResources.files.add": "Adicionar arquivo",
  "settingsResources.files.upload": "Enviar arquivo",
  "settingsResources.files.create": "Criar arquivo",
  "settingsInfra.setup": "Configuração",
  "settingsInfra.services": "Serviços",
  "settingsInfra.environment": "Ambiente",
  "settingsInfra.builderConnected":
    "Conectado. Os créditos da sua conta mantêm cada serviço marcado com Builder.io.",
  "settingsInfra.builderNotConnected":
    "Não conectado. Configure cada serviço por conta própria ou use o Builder.io para aplicar os créditos da sua conta.",
  "settingsInfra.builderOverrideDescription":
    "O fallback da implantação está disponível. Use sua própria conta do Builder.io para substituí-lo.",
  "settingsInfra.builderStorageHint":
    "O armazenamento de objetos mantém os arquivos enviados e permite reutilizar seus URLs em toda a conversa. Use o Builder.io ou o bucket compatível com S3 abaixo.",
  "settingsInfra.storageBuilderGrantMissing":
    "Builder.io está conectado, mas ainda não pode armazenar arquivos enviados. Reconecte para conceder acesso a uploads ou configure um bucket abaixo.",
  "settingsInfra.storageBuilderStatusUnknown":
    "Não foi possível verificar o acesso de upload do Builder.io. Tente novamente ou configure um bucket abaixo.",
  "settingsInfra.reconnectBuilderUploads": "Conceder acesso a uploads",
  "settingsInfra.builderUnknown":
    "Não foi possível verificar a conexão com o Builder.io.",
  "settingsInfra.manage": "Gerenciar",
  "settingsInfra.connect": "Conectar",
  "settingsInfra.connecting": "Conectando…",
  "settingsInfra.setUp": "Configurar",
  "settingsInfra.view": "Ver",
  "settingsInfra.retry": "Tentar novamente",
  "settingsInfra.close": "Fechar",
  "settingsInfra.cancel": "Cancelar",
  "settingsInfra.save": "Salvar",
  "settingsInfra.saving": "Salvando…",
  "settingsInfra.required": "Obrigatório",
  "settingsInfra.recommended": "Recomendado",
  "settingsInfra.optional": "Opcional",
  "settingsInfra.builderRecommended":
    "Use os créditos da sua conta Builder.io em todos os serviços abaixo. Plano gratuito disponível.",
  "settingsInfra.builderOnly": "Somente Builder.io",
  "settingsInfra.rowDescription": "{{source}} · {{use}}",
  "settingsInfra.notSetUp": "Não configurado",
  "settingsInfra.availableWithBuilder": "Disponível com o Builder.io",
  "settingsInfra.loadFailed": "Não foi possível carregar.",
  "settingsInfra.aiModel": "Modelo de IA",
  "settingsInfra.useEveryApp": "Todos os apps",
  "settingsInfra.storageBucket": "{{provider}}, bucket {{bucket}}",
  "settingsInfra.useUploads": "Uploads em todos os apps",
  "settingsInfra.storageTitle": "Armazenamento de arquivos",
  "settingsInfra.storageIntro":
    "Novos uploads vão para o seu bucket. Os arquivos existentes ficam onde estão.",
  "settingsInfra.voice": "Entrada de voz",
  "settingsInfra.images": "Geração de imagens",
  "settingsInfra.embeddings": "Embeddings",
  "settingsInfra.useVoice": "Ditado em todos os apps",
  "settingsInfra.useImages": "Slides e Design",
  "settingsInfra.useEmbeddings": "Pesquisa no Brain",
  "settingsInfra.whyVoice":
    "Transforma fala em texto. Digitar sempre funciona sem ele.",
  "settingsInfra.whyImages": "Gera imagens para slides e designs.",
  "settingsInfra.whyEmbeddings":
    "Melhora a pesquisa semântica. A pesquisa por palavra-chave continua funcionando sem ele.",
  "settingsInfra.semanticSearch": "Pesquisa semântica",
  "settingsInfra.semanticSearchOn":
    "Encontra páginas pelo significado, além das palavras. O texto das páginas e as pesquisas vão para o provedor de Embeddings.",
  "settingsInfra.semanticSearchOff":
    "Desativada. A pesquisa encontra só palavras, e nenhum texto de página vai para o provedor de Embeddings.",
  "settingsInfra.semanticSearchUnknown":
    "Não foi possível saber se a pesquisa semântica está ativada.",
  "settingsInfra.semanticSearchTurnedOn":
    "A pesquisa semântica está ativada. As páginas existentes são indexadas em segundo plano.",
  "settingsInfra.semanticSearchTurnedOff":
    "A pesquisa semântica está desativada. Os vetores de páginas armazenados foram excluídos.",
  "settingsInfra.semanticSearchSaveFailed":
    "Não foi possível alterar a pesquisa semântica.",
  "settingsInfra.designSystem": "Inteligência do design system",
  "settingsInfra.whyDesignSystem":
    "Mantém slides e designs gerados alinhados à marca.",
  "settingsInfra.whyBackground":
    "Faz alterações no código a partir da produção.",
  "settingsInfra.whyBrowser":
    "Permite que o agente use um navegador em produção.",
  "settingsInfra.whyWebSearch":
    "Encontra informações públicas atuais e documentação oficial.",
  "settingsInfra.provider": "Provedor",
  "settingsInfra.keyOrg": "Usa a chave do {{provider}} da organização.",
  "settingsInfra.manageKey": "Gerenciar chave",
  "settingsInfra.keyPersonal":
    "Sua chave do {{provider}} é pessoal. Os serviços precisam de uma chave da organização.",
  "settingsInfra.keyNone":
    "Os serviços usam chaves da organização, e ainda não há uma chave do {{provider}}.",
  "settingsInfra.keyUnavailable":
    "Não foi possível verificar a chave do {{provider}} da organização.",
  "settingsInfra.useBuilder": "Usar o Builder.io",
  "settingsInfra.addNamed": "Adicionar {{provider}}",
  "settingsInfra.serviceSaved": "{{service}} agora usa {{provider}}.",
  "settingsInfra.serviceSaveFailed": "Não foi possível alterar {{service}}.",
  "settingsInfra.reindex":
    "Reindexe o Brain para que a pesquisa semântica inclua os itens existentes.",
  "settingsInfra.variables": "Variáveis obrigatórias",
  "settingsInfra.databaseHosted":
    "{{name}}, definido no seu host. Todos os apps o compartilham.",
  "settingsInfra.databaseHostedSingle": "{{name}}, definido no seu host.",
  "settingsInfra.databaseLocal":
    "{{name}} neste computador. Defina DATABASE_URL no seu host antes de implantar.",
  "settingsInfra.databaseMissing":
    "Não definido. Defina DATABASE_URL no seu host.",
  "settingsInfra.hostingWorkspace":
    "{{host}}. O workspace implanta cada app no próprio endereço.",
  "settingsInfra.hostingSingle": "{{host}}, em {{address}}.",
  "settingsInfra.hostingPlain": "{{host}}.",
  "settingsInfra.hostOwnServer": "Seu próprio servidor",
  "settingsInfra.hostThisComputer": "Este computador",
  "settingsInfra.variablesSet": "{{keys}} estão definidas no seu host.",
  "settingsInfra.variablesMissing": "Defina {{keys}} no seu host.",
  "settingsInfra.dbConnected": "Conectado",
  "settingsInfra.dbLocal": "Neste computador",
  "settingsInfra.notSet": "Não definido",
  "settingsInfra.set": "Definida",
  "settingsInfra.dbIntro":
    "Cada app lê o banco de dados antes de iniciar, então ele é definido uma vez no seu host. Para mudar para outro banco de dados:",
  "settingsInfra.dbStep1":
    "Crie um banco de dados Postgres no Neon, no Supabase ou em qualquer host Postgres.",
  "settingsInfra.dbStep2":
    "Defina {{key}} com a string de conexão no ambiente do seu host.",
  "settingsInfra.dbStep3":
    "Implante novamente. As migrações rodam durante a implantação.",
  "settingsInfra.dbOwn":
    "Para dar a um app o próprio banco de dados, defina a variável dele, como {{key}}.",
  "settingsInfra.hostIntroWorkspace":
    "O workspace implanta cada app, cada um no próprio endereço. Para hospedar na Vercel, na Cloudflare ou no seu próprio servidor:",
  "settingsInfra.hostIntro":
    "Para hospedar na Vercel, na Cloudflare ou no seu próprio servidor:",
  "settingsInfra.hostStep1":
    "Escolha o destino com {{key}}, como vercel, cloudflare_module ou node.",
  "settingsInfra.hostStep2":
    "Dê ao novo host o mesmo ambiente, incluindo {{keys}}.",
  "settingsInfra.hostStep3":
    "Implante. Em um workspace, isso cria cada app e mostra o comando de publicação:",
  "settingsInfra.envIntro":
    "Cada app lê esses valores antes de iniciar. Defina-os uma vez no seu host e implante novamente.",
  "settingsInfra.varDatabaseUrl": "Sua string de conexão do Postgres.",
  "settingsInfra.varA2a":
    "Permite que os apps deste workspace chamem uns aos outros. Em um workspace, também assina as sessões de login quando BETTER_AUTH_SECRET não está definida.",
  "settingsInfra.varBetterAuth":
    "Assina as sessões de login. Use pelo menos 32 caracteres aleatórios.",
  "settingsInfra.varAppUrl":
    "Só é necessário quando o host não consegue informar ao app a URL pública.",
  "settingsInfra.varEncryption":
    "Criptografa as chaves salvas nas Configurações. Sem ela, o workspace deriva uma de A2A_SECRET.",
  "settingsInfra.varEncryptionSingle":
    "Criptografa as chaves salvas nas Configurações. Sem ela, o app deriva uma de BETTER_AUTH_SECRET.",
  "settingsInfra.varWeak":
    "Curta demais. Use pelo menos 32 caracteres aleatórios.",
  "settingsInfra.varWeakLabel": "Curta demais",
  "settingsInfra.generateSecret": "Para gerar um segredo:",
  "settingsInfra.copy": "Copiar",
  "settingsInfra.copied": "Copiado",
  "settingsInfra.copyFailed": "Não foi possível copiar.",
  "settingsApiKeys.addKey": "Adicionar chave",
  "settingsApiKeys.adding": "Adicionando…",
  "settingsApiKeys.availableTo": "Disponível para",
  "settingsApiKeys.deleteKey": "Excluir chave",
  "settingsApiKeys.deleting": "Excluindo…",
  "settingsApiKeys.deleteTitle": "Excluir {{name}}?",
  "settingsApiKeys.everyoneIn": "Todos em {{org}}",
  "settingsApiKeys.getKey": "Obter chave",
  "settingsApiKeys.hideKeys": "Ocultar chaves",
  "settingsApiKeys.justMe": "Só eu",
  "settingsApiKeys.keyAdded": "Chave adicionada",
  "settingsApiKeys.keyDeleted": "Chave excluída",
  "settingsApiKeys.loadFailed": "Não foi possível carregar suas chaves.",
  "settingsApiKeys.manageKey": "Gerenciar {{name}}",
  "settingsApiKeys.managedKeys": "Gerenciadas por integrações",
  "settingsApiKeys.managedName": "{{owner}} gerencia esta chave.",
  "settingsApiKeys.managedTooltip":
    "Criada e rotacionada por {{owner}}. Desconecte-a por lá.",
  "settingsApiKeys.membersLocked":
    "Somente proprietários e administradores podem compartilhar chaves com {{org}}.",
  "settingsApiKeys.modelFootnote":
    "Para usar seu próprio provedor de modelos, {{link}}.",
  "settingsApiKeys.modelFootnoteLink": "adicione-o em Modelo",
  "settingsApiKeys.name": "Nome",
  "settingsApiKeys.noKeys": "Nenhuma chave ainda",
  "settingsApiKeys.noKeysDescription":
    "Adicione uma chave para que seus apps e o agente acessem um serviço.",
  "settingsApiKeys.orgKeys": "Chaves da organização",
  "settingsApiKeys.providerInModel": "Adicione {{provider}} em {{link}}.",
  "settingsApiKeys.replaceTitle": "Substituir {{name}}",
  "settingsApiKeys.replaceValue": "Substituir valor",
  "settingsApiKeys.saving": "Salvando…",
  "settingsApiKeys.showKeys_many": "Mostrar {{count}} chaves",
  "settingsApiKeys.showKeys_one": "Mostrar {{count}} chave",
  "settingsApiKeys.showKeys_other": "Mostrar {{count}} chaves",
  "settingsApiKeys.test": "Testar",
  "settingsApiKeys.testPassed": "O valor salvo funciona.",
  "settingsApiKeys.usedBy": "Usada por {{link}}",
  "settingsApiKeys.value": "Valor",
  "settingsApiKeys.valueReplaced": "Valor substituído",
  "settingsApiKeys.yourKeys": "Suas chaves",
  "settingsModel.addEndpoint": "Adicionar uma URL de endpoint",
  "settingsModel.addNamed": "Adicionar {{provider}}",
  "settingsModel.addProvider": "Adicionar provedor",
  "settingsModel.adding": "Adicionando",
  "settingsModel.affectsOrg": "Isso afeta todas as pessoas em {{org}}.",
  "settingsModel.affectsYou": "Isso afeta só você.",
  "settingsModel.allApps": "Todos os apps",
  "settingsModel.apiKey": "Chave de API",
  "settingsModel.builderConnected": "Conectado · {{space}}",
  "settingsModel.builderConnectedPlain": "Conectado",
  "settingsModel.builderOrgNotConnectedAdmin":
    "Não conectado. Use o Builder.io para habilitar o acesso de todas as pessoas em {{org}}.",
  "settingsModel.builderOrgNotConnectedMember":
    "Não conectado. Um proprietário ou administrador pode habilitar o Builder.io para todos.",
  "settingsModel.builderPersonalConnect":
    "Use sua própria conta do Builder.io para acessar os créditos dela.",
  "settingsModel.builderPersonalInsteadOfOrg":
    "Use sua própria conta do Builder.io em vez da conexão da organização.",
  "settingsModel.builderPersonalOverOrg":
    "Conectado · {{space}}. Usado no lugar da conexão da organização.",
  "settingsModel.builderPersonalOverOrgPlain":
    "Conectado. Usado no lugar da conexão da organização.",
  "settingsModel.builderOrgOverPersonal":
    "Conectado. A conexão da organização é usada no lugar.",
  "settingsModel.builderUnknown":
    "Não foi possível verificar a conexão com o Builder.io.",
  "settingsModel.cancel": "Cancelar",
  "settingsModel.change": "Alterar",
  "settingsModel.chatgptConnected": "Conectado",
  "settingsModel.chatgptDescription":
    "Use modelos elegíveis da OpenAI pelo seu plano do ChatGPT.",
  "settingsModel.chatgptPopupBlocked":
    "Permita pop-ups para este site e tente de novo.",
  "settingsModel.chatgptTitle": "Acesso ao plano do ChatGPT",
  "settingsModel.chatgptAddAccount": "Adicionar outra conta",
  "settingsModel.chatgptConnecting": "Conectando…",
  "settingsModel.chatgptContinue": "Continuar com o ChatGPT",
  "settingsModel.chatgptDisconnect": "Desconectar",
  "settingsModel.chatgptDisconnectTitle": "Desconectar o ChatGPT?",
  "settingsModel.chatgptDisconnectDescription":
    "A conta {{account}} será desconectada deste app e o agente deixará de usar seu plano do ChatGPT. Você pode entrar de novo quando quiser.",
  "settingsModel.chatgptDisconnecting": "Desconectando…",
  "settingsModel.chatgptRemoveLegacySignIn": "Remover acesso antigo",
  "settingsModel.chatgptLegacySignInDetails":
    "Um login antigo do ChatGPT está salvo aqui. O fluxo oficial não pode usá-lo.",
  "settingsModel.chatgptManageAccess": "Gerenciar no ChatGPT",
  "settingsModel.chatgptRemoteRevocationUnconfirmed":
    "Desconectado aqui. O acesso pode continuar ativo no ChatGPT.",
  "settingsModel.chatgptLocalOnly":
    "Apps de código aberto podem ser usados sem solicitação quando executados localmente com um callback de loopback; não é necessário solicitar acesso de parceiro. Apps hospedados em *.agent-native.com precisam da aprovação do operador e de um callback hospedado.",
  "settingsModel.chatgptPersonalScopeOnly":
    "Use o acesso ao plano do ChatGPT com uma conta pessoal. No desenvolvimento local, defina access.autoCreateDefaultOrg como false antes de entrar.",
  "settingsModel.chatgptScopeUnresolved":
    "O app não conseguiu confirmar o escopo da sua conta. Conclua a configuração local e recarregue as configurações.",
  "settingsModel.chatgptNoDirectUse":
    "Reconecte e permita o acesso direto aos modelos para usar esta conta do ChatGPT.",
  "settingsModel.chatgptReconnect": "Reconectar",
  "settingsModel.chatgptSelectAccount": "Conta do ChatGPT",
  "settingsModel.chatgptUsageLimit":
    "O limite de uso do seu plano do ChatGPT foi atingido.",
  "settingsModel.t3CodeTitle": "T3 Code",
  "settingsModel.t3CodeDescription":
    "Marque o Claude Code e o Codex nos comentários. Eles rodam com seus próprios planos, no seu computador, pelo T3 Code.",
  "settingsModel.t3CodeConnect": "Conectar",
  "settingsModel.t3CodeReadOnly": "Somente leitura",
  "settingsModel.t3CodeCanStart": "Pode iniciar threads",
  "settingsModel.t3CodeReadOnlyHint":
    "Somente leitura não inicia threads. Conecte de novo e escolha Supervised ou superior para que seus agentes possam responder.",
  "settingsModel.t3CodeNoAgents":
    "O T3 Code não tem o Claude Code nem o Codex conectados.",
  "settingsModel.t3CodeSignInAgain":
    "O T3 vai pedir que você entre de novo em {{date}}.",
  "settingsModel.t3CodeReconnectHint":
    "O T3 Code encerrou este acesso. Conecte de novo para marcar seus agentes.",
  "settingsModel.t3CodeUnreachable":
    "Não foi possível acessar o T3 Code. Verifique se ele está aberto e se o T3 Connect está ativado para este computador.",
  "settingsModel.t3CodeDialogTitle": "Conectar o T3 Code",
  "settingsModel.t3CodeDialogDescription":
    "Suas marcações vão para o T3 Code no seu computador. Seus acessos ao Claude Code e ao Codex ficam lá; este app nunca os vê.",
  "settingsModel.t3CodeDialogStep1":
    "No computador onde seus agentes vão rodar, abra Settings › Sharing & access no T3 Code, escolha Use in another app (MCP), depois Something else… e copie a URL.",
  "settingsModel.t3CodeDialogStep2":
    "Cole aqui. O T3 Connect precisa estar ativado para este app alcançar seu computador.",
  "settingsModel.t3CodeAddressLabel": "URL MCP do T3 Code",
  "settingsModel.t3CodeAccessHint":
    "Em seguida, o T3 Code pergunta o que este app pode fazer. Escolha Supervised ou superior para que seus agentes possam responder.",
  "settingsModel.t3CodeContinue": "Continuar no T3 Code",
  "settingsModel.t3CodeChecking": "Verificando…",
  "settingsModel.t3CodeAddressHttp":
    "Use o endereço https que o T3 Connect fornece. Um endereço http simples não consegue concluir o acesso.",
  "settingsModel.t3CodeAddressInvalid":
    "Isso não é um endereço web. Copie-o com Copy MCP URL no T3 Code.",
  "settingsModel.t3CodeAddressNotMcp":
    "O endereço deve terminar em /mcp. Copie-o com Copy MCP URL no T3 Code.",
  "settingsModel.t3CodeAddressUnreachable":
    "Não foi possível acessar o T3 Code nesse endereço. Ative o T3 Connect para este computador no T3 Code e use o endereço que o Copy MCP URL fornece.",
  "settingsModel.t3CodeDisconnectTitle": "Desconectar o T3 Code?",
  "settingsModel.t3CodeDisconnectDescription":
    "O Claude Code e o Codex saem do seu menu @, e o T3 Code recebe o pedido para encerrar este acesso. Você pode conectar de novo quando quiser.",
  "settingsModel.checkAgain": "Verificar de novo",
  "settingsModel.checkedJustNow": "Verificada agora mesmo.",
  "settingsModel.checkedOn": "Verificada em {{date}}.",
  "settingsModel.checking": "Verificando sua chave com {{provider}}",
  "settingsModel.checkingEndpoint": "Verificando o endpoint",
  "settingsModel.checkingOllama": "Verificando os modelos instalados…",
  "settingsModel.checkingSaved": "Verificando a chave salva",
  "settingsModel.chooseModel": "Escolha um modelo",
  "settingsModel.clear": "Limpar",
  "settingsModel.defaultModelDescription":
    "Usado em todos os apps, a menos que o app defina o próprio.",
  "settingsModel.defaultModelNeedsProvider":
    "Adicione um provedor para escolher um modelo padrão.",
  "settingsModel.disconnect": "Desconectar",
  "settingsModel.effectDefaultStops":
    "Os chats param até que outro provedor seja configurado.",
  "settingsModel.effectDefaultSwitches": "O modelo padrão muda para {{next}}.",
  "settingsModel.effectKeepsOrg":
    "Continua funcionando com a chave da organização.",
  "settingsModel.effectKeepsVault":
    "Continua funcionando com a chave do Vault.",
  "settingsModel.effectKeepsWorkspace":
    "Continua funcionando com a chave do espaço de trabalho.",
  "settingsModel.effectModelsLeave":
    "Os modelos do {{provider}} saem do seletor de modelos.",
  "settingsModel.emptyAskAdmin":
    "Peça a um proprietário ou administrador para adicionar um.",
  "settingsModel.emptyDescription":
    "O agente precisa de um provedor para responder.",
  "settingsModel.emptyDescriptionBuilder":
    "O agente precisa de um provedor para responder. Recomendamos o Builder.io para acesso a modelos, automação de navegador, armazenamento de arquivos e identidade do workspace. Plano gratuito disponível.",
  "settingsModel.emptyTitle": "Adicione um provedor de modelos",
  "settingsModel.endpointFirst": "Primeiro, insira a URL do endpoint.",
  "settingsModel.endpointHint":
    "Opcional. Use para o LiteLLM ou outro gateway compatível com a OpenAI.",
  "settingsModel.endpointUrl": "URL do endpoint",
  "settingsModel.keyHint":
    "Crie uma em {{host}}. O {{provider}} cobra diretamente.",
  "settingsModel.keyPlaceholder": "Cole sua chave do {{provider}}",
  "settingsModel.labs": "Labs",
  "settingsModel.loadFailed": "Não foi possível carregar os provedores.",
  "settingsModel.lockedTip":
    "Somente proprietários e administradores podem alterar isso.",
  "settingsModel.manage": "Gerenciar",
  "settingsModel.maxIterationsDescription":
    "Por quanto tempo uma resposta pode trabalhar antes de pausar.",
  "settingsModel.maxIterationsInvalid":
    "Insira um número inteiro de {{min}} a {{max}}.",
  "settingsModel.modelCount_many": "{{count}} modelos",
  "settingsModel.modelCount_one": "{{count}} modelo",
  "settingsModel.modelCount_other": "{{count}} modelos",
  "settingsModel.modelOption": "{{model}} · {{provider}}",
  "settingsModel.models": "Modelos",
  "settingsModel.modelsHint":
    "Os modelos selecionados aparecem no seletor de modelos.",
  "settingsModel.modelsHintService":
    "Os modelos de chat são opcionais. Deixe-os desmarcados para usar esta chave só para {{service}}.",
  "settingsModel.modelsIdle":
    "Cole uma chave para ver os modelos que ela pode usar.",
  "settingsModel.modelsIdleOllama":
    "Insira a URL do endpoint para ver os modelos instalados.",
  "settingsModel.modelsSaveFailed":
    "A chave foi salva, mas a lista de modelos não. {{message}}",
  "settingsModel.noChatModels": "Nenhum modelo de chat",
  "settingsModel.noModelsFound": "Nenhum modelo encontrado.",
  "settingsModel.notSet": "Não definido",
  "settingsModel.nothingElse": "Nada mais usa esta chave.",
  "settingsModel.ollamaHint": "Não é necessária chave de API.",
  "settingsModel.orgProviders": "Provedores da organização",
  "settingsModel.orgSettings": "Configurações da organização",
  "settingsModel.organization": "Organização",
  "settingsModel.pasteFirst": "Primeiro, cole uma chave.",
  "settingsModel.personal": "Pessoal",
  "settingsModel.personalProviders": "Provedores pessoais",
  "settingsModel.previewFailed": "Não foi possível verificar o que isso afeta.",
  "settingsModel.provider": "Provedor",
  "settingsModel.providerErrorHeadline":
    "O {{provider}} não conseguiu verificar esta chave",
  "settingsModel.reasonEndpoint": "Verifique a URL do endpoint.",
  "settingsModel.reasonOllamaUnreachable":
    "Verifique a URL e se o Ollama está em execução.",
  "settingsModel.reasonPrefix":
    "As chaves do {{provider}} começam com {{prefix}}.",
  "settingsModel.reasonRejected":
    "Verifique se você copiou a chave inteira ou crie uma nova.",
  "settingsModel.reasonTryAgain": "Tente de novo em instantes.",
  "settingsModel.reasonWrongProvider": "Parece uma chave do {{provider}}.",
  "settingsModel.reasonWrongProviderVowel": "Parece uma chave do {{provider}}.",
  "settingsModel.reconnect": "Reconectar",
  "settingsModel.rejected":
    "O {{provider}} recusou esta chave em {{date}}. Os chats que a usam param até você substituí-la.",
  "settingsModel.rejectedAskAdmin":
    "O {{provider}} recusou esta chave em {{date}}. Peça a um proprietário ou administrador para substituí-la.",
  "settingsModel.rejectedHeadline": "O {{provider}} recusou esta chave",
  "settingsModel.unreadable":
    "Não foi possível ler a configuração salva do provedor. Substitua-a para restaurar o acesso.",
  "settingsModel.unreadableAskAdmin":
    "Não foi possível ler a configuração salva do provedor. Peça a um proprietário ou administrador para substituí-la.",
  "settingsModel.remove": "Remover",
  "settingsModel.removeProvider": "Remover provedor",
  "settingsModel.removeTitle": "Remover {{provider}}?",
  "settingsModel.removing": "Removendo",
  "settingsModel.replace": "Substituir",
  "settingsModel.replaceEndpoint": "Substituir endpoint",
  "settingsModel.replaceKey": "Substituir chave",
  "settingsModel.restrictBody":
    "Os membros só podem usar provedores da organização.",
  "settingsModel.restrictConfirm": "Restringir chaves",
  "settingsModel.restrictDescription":
    "Os membros só podem usar provedores da organização, e as chaves que adicionaram param de funcionar.",
  "settingsModel.restrictLabel": "Restringir chaves de API pessoais",
  "settingsModel.restrictMemberBuilder":
    "A conexão pessoal com o Builder.io para de funcionar.",
  "settingsModel.restrictMemberChats":
    "Os chats passam a usar provedores da organização.",
  "settingsModel.restrictMemberKeys_many":
    "As chaves do {{providers}} param de funcionar.",
  "settingsModel.restrictMemberKeys_one":
    "A chave do {{providers}} para de funcionar.",
  "settingsModel.restrictMemberKeys_other":
    "As chaves do {{providers}} param de funcionar.",
  "settingsModel.restrictNewKeysBody":
    "Os membros não podem adicioná-las. Proprietários e administradores ainda podem.",
  "settingsModel.restrictNewKeysTitle": "Novas chaves pessoais",
  "settingsModel.restrictTitle": "Restringir chaves de API pessoais?",
  "settingsModel.restricted":
    "Proprietários e administradores restringiram as chaves de API pessoais.",
  "settingsModel.restrictedRow":
    "Não é usada enquanto as chaves de API pessoais estiverem restritas.",
  "settingsModel.restricting": "Restringindo",
  "settingsModel.retry": "Tentar de novo",
  "settingsModel.save": "Salvar",
  "settingsModel.savedRejected":
    "O {{provider}} recusou a chave salva. Cole uma nova.",
  "settingsModel.saving": "Salvando",
  "settingsModel.selectAll": "Selecionar tudo",
  "settingsModel.settingLoadFailed":
    "Não foi possível carregar esta configuração.",
  "settingsModel.unreachableHeadline":
    "Não foi possível acessar o {{provider}}",
  "settingsModel.view": "Ver",
  "settingsModel.whatHappens": "O que acontece",
  "settingsModel.who": "Quem pode usar",
  "settingsModel.whoHintAdmin":
    "Provedores pessoais são só seus. Provedores da organização funcionam para todas as pessoas em {{org}}.",
  "settingsModel.whoHintMember":
    "Somente proprietários e administradores podem adicionar provedores da organização.",
  "settingsModel.whoHintService": "Os serviços usam chaves da organização.",
  "settingsSubAgents.connect": "Conectar agente",
  "settingsSubAgents.orgApps": "Apps de {{org}}",
  "settingsSubAgents.workspaceApps": "Apps do workspace",
  "settingsSubAgents.external": "Agentes externos",
  "settingsSubAgents.custom": "Agentes personalizados",
  "settingsSubAgents.managedByAdmins": "Gerenciado por administradores",
  "settingsSubAgents.appsEmpty": "Nenhum app conectado ainda",
  "settingsSubAgents.externalEmpty":
    "Conecte Foundry, Gemini Enterprise, Anthropic ou qualquer agente A2A.",
  "settingsSubAgents.externalEmptyTitle": "Nenhum agente externo ainda",
  "settingsSubAgents.customEmpty":
    "Defina um agente especializado para o qual o agente principal possa delegar.",
  "settingsSubAgents.customEmptyTitle": "Nenhum agente personalizado ainda",
  "settingsSubAgents.addAgent": "Adicionar agente",
  "settingsSubAgents.describe": "Descrever para o agente",
  "settingsSubAgents.describePlaceholder":
    "Um agente de design que critica layouts e sugere direções de UI",
  "settingsSubAgents.write": "Escrever você mesmo",
  "settingsSubAgents.name": "Nome",
  "settingsSubAgents.description": "Descrição",
  "settingsSubAgents.instructions": "Instruções",
  "settingsSubAgents.loadFailed":
    "Não foi possível carregar os agentes conectados.",
  "settingsSubAgents.statusUnreachable": "Inacessível",
  "settingsSubAgents.edit": "Editar",
  "settingsSubAgents.editTitle": "Editar {{name}}",
  "settingsSubAgents.removeDescription":
    "O agente deixa de delegar para {{name}} para todos em {{org}}.",
  "settingsSubAgents.removeDescriptionSolo":
    "O agente deixa de delegar para {{name}}.",
  "settingsSubAgents.directoryTitle": "Conectar um agente",
  "settingsSubAgents.anyAgent": "Qualquer agente A2A",
  "settingsSubAgents.anyAgentHint": "Cole a URL de um card de agente.",
  "settingsSubAgents.registryLink": "Explorar o Global A2A Registry",
  "settingsSubAgents.connectTitle": "Conectar {{name}}",
  "settingsSubAgents.close": "Fechar",
  "observability.insights.rawTrace":
    "Trace bruto (todos os spans, com entradas e saídas)",
  "reportProblem.menuItem": "Relatar um problema",
  "reportProblem.title_one":
    "Anexar o que o app fez no último {{count}} segundo?",
  "reportProblem.title_many":
    "Anexar o que o app fez nos últimos {{count}} segundos?",
  "reportProblem.title_other":
    "Anexar o que o app fez nos últimos {{count}} segundos?",
  "reportProblem.noEvents": "Nada registrado ainda.",
  "reportProblem.send": "Enviar ao agente",
  "reportProblem.copy": "Copiar relatório do problema",
  "reportProblem.attaching": "Anexando…",
  "reportProblem.notAttached": "O relatório não foi anexado.",
  "reportProblem.agentMessage":
    "Algo deu errado no app. Use o relatório do problema anexado para explicar o que aconteceu.",
  "unsupportedDevice.title": "Abra em uma tela maior",
  "unsupportedDevice.titleDeck": "Abra esta apresentação em uma tela maior",
  "unsupportedDevice.titleDesign": "Abra este design em uma tela maior",
  "unsupportedDevice.body":
    "O {{app}} funciona em iPad, tablets e computadores. Envie o link para você mesmo para continuar por lá.",
  "unsupportedDevice.email": "Enviar o link por e-mail",
  "unsupportedDevice.share": "Compartilhar link",
  "unsupportedDevice.copy": "Copiar link",
  "unsupportedDevice.copyFailed": "Não foi possível copiar o link",
  "unsupportedDevice.copied": "Link copiado",
  "unsupportedDevice.emailSubject": "Abra o {{app}} no seu computador",
  "composer.stop": "Parar",
  "message.copyCode": "Copiar código",
  "message.codeCopied": "Copiado",
  "message.codeBlock": "Bloco de código",
  "message.codeBlockLanguage": "Código {{language}}",
  "message.table": "Tabela",
  "message.runStopped": "Interrompido",
  "message.responseReady": "Resposta pronta",
  "message.responseFailed": "Falha na resposta",
  "message.waitingForApproval": "Aguardando aprovação",
  "message.waitingForInput": "Aguardando resposta",
  "message.workSummaryFailedCount":
    "{{summary}}, tentativas com falha: {{count}}",
  "message.taskStatusPending": "Pendente",
  "message.taskStatusRunning": "Em execução",
  "message.taskStatusCompleted": "Concluído",
  "message.taskStatusFailed": "Falhou",
  "message.taskStatusAwaitingInput": "Precisa de resposta",
  "message.untitledTask": "Tarefa sem título",
  "message.connectProvider": "Conectar {{provider}}",
  "message.connectionDeclined": "{{provider}} não conectado",
  "message.connectionAdminRequiredTitle":
    "{{provider}} precisa de um administrador",
  "message.branchPositionLabel": "Resposta {{index}} de {{count}}",
  "message.taskListChecked": "Concluída",
  "message.taskListUnchecked": "Não concluída",
  "message.threadLoadFailed": "Não foi possível carregar este chat.",
  "common.reconnect": "Reconectar",
  "message.closeTabFailed":
    "Não foi possível fechar esta aba. Tente novamente.",
  "message.restoreInProgress":
    "Uma restauração do histórico do chat já está em andamento.",
  "message.restoreUnavailable": "Uma execução do chat já está em andamento.",
  "message.restoreSubmissionInProgress":
    "Um envio do chat já está em andamento.",
  "composer.agentSection": "Agente",
  "composer.modelSection": "Modelo",
  "composer.effortSection": "Esforço",
  "composer.modelButtonWithAgent": "{{model}}. Agente: {{agent}}",
  "guided.title": "Antes de gerar",
  "guided.description":
    "Use Outro para detalhes personalizados ou deixe o agente decidir.",
  "guided.skip": "Pular",
  "guided.continue": "Continuar",
  "guided.exploreLabel": "Explorar algumas opções",
  "guided.exploreDescription":
    "Mostre algumas direções diferentes antes de decidir.",
  "guided.decideLabel": "Deixar o agente decidir",
  "guided.decideDescription": "Use seu julgamento e siga em frente.",
  "guided.other": "Outro…",
  "guided.otherDescription": "Diga ao agente exatamente o que você quer dizer.",
  "guided.recommended": "Recomendado",
  "guided.question": "Pergunta",
  "guided.questionProgress": "{{current}}/{{total}}",
  "guided.questionProgressLabel": "{{current}} de {{total}}",
  "guided.ownResponse": "Ou escreva sua própria resposta",
  "guided.next": "Próxima",
  "guided.send": "Enviar",
  "guided.dismiss": "Dispensar perguntas",
  "guided.chooseFiles": "Escolher arquivos…",
  "guided.typeAnswer": "Digite sua resposta…",
  "guided.typeCustomAnswer": "Digite uma resposta personalizada…",
  "guided.dropFiles": "Arraste arquivos para cá ou",
  "guided.browseFiles": "procure",
  "guided.removeFile": "Remover {{name}}",
  "guided.submitMessage": "Aqui estão minhas respostas. Pode seguir.",
  "guided.skipMessage": "Pule as perguntas e deixe o agente decidir.",
  "agentPanel.terminalTab": "Terminal {{index}}",
  "agentPanel.mainThread": "Principal",
  "agentPanel.chatTabs": "Conversas",
  "agentPanel.clisLoadFailed": "Não foi possível carregar as CLIs.",
  "agentPanel.terminalTabs": "Terminais",
  "agentPanel.subAgentTabs": "Subagentes",
  "agentPanel.resizePanel": "Redimensionar painel do agente",
  "keepTabOpen.title": "Mantenha esta aba aberta.",
  "keepTabOpen.body":
    "Esta tarefa continua pelo seu navegador. Se você fechar ou sair desta aba, ela será pausada até você voltar.",
  "conversation.empty": "Nenhuma mensagem ainda",
  "conversation.loading": "Carregando sessão",
  "conversation.open": "Abrir",
  "conversation.toolInput": "Entrada",
  "conversation.toolResult": "Resultado",
  "mcpApps.loading": "Carregando app",
  "mcpApps.resourceUnavailable": "O recurso do app MCP não estava disponível.",
  "mcpApps.openInNewTab": "Abrir em uma nova aba",
  "mcpApps.initFailed": "Não foi possível inicializar o app MCP.",
  "mcpApps.readOnly": "Este app MCP salvo é somente leitura.",
  "markdown.opensInNewTab": "(abre em uma nova aba)",
  "iframeEmbed.blocked": "Incorporação bloqueada",
  "iframeEmbed.missingSrc": "Fonte ausente",
  "iframeEmbed.crossOrigin": "URL de outra origem não permitida",
  "iframeEmbed.embeddedContent": "Conteúdo incorporado",
  "codeAgent.working":
    "O agente de código está trabalhando na sua solicitação…",
  "codeAgent.applied": "Alterações de código aplicadas",
  "toolCells.showEarlierLines": "Mostrar {{count}} linhas anteriores",
  "toolCells.showMoreLines": "Mostrar mais {{count}} linhas",
  "toolCells.partial": "Parcial",
  "toolCells.callPeer": "Chamar {{agent}}",
  "toolCells.notRun": "Não executado",
  "toolCells.timedOut": "Tempo esgotado",
  "toolCells.exitCode": "Código de saída {{code}}",
  "toolCells.copyOutput": "Copiar saída",
  "toolCells.lineAdded": "Adicionado",
  "toolCells.lineRemoved": "Removido",
  "codeRequired.requestFailed": "Falha na solicitação ({{status}})",
  "chatFirst.chats": "Conversas",
  "chatFirst.noChats": "Nenhuma conversa ainda.",
  "chatFirst.newTab": "Nova aba",
  "chatFirst.agentNavigation": "Navegação do agente",
  "chatFirst.primaryNavigation": "Navegação principal",
  "chatFirst.newChat": "Novo chat",
  "chatFirst.search": "Pesquisar",
  "chatFirst.workspaceApps": "Apps",
  "chatFirst.allApps": "Todos os apps",
  "chatFirst.integrations": "Integrações",
  "chatFirst.scheduled": "Agendados",
  "chatFirst.createWorkspaceApp": "Criar app",
  "chatFirst.openApp": "Abrir {{name}}",
  "chatFirst.appLabel": "App {{name}}",
  "chatFirst.appsLoadError": "Não foi possível carregar os apps",
  "chatFirst.noWorkspaceApps": "Nenhum app ainda",
  "chatFirst.createApp": "Criar app",
  "chatFirst.retry": "Tentar novamente",
  "chatFirst.dismiss": "Dispensar",
  "chatFirst.unpinApp": "Desafixar este app",
  "chatFirst.pinApp": "Fixar este app",
  "chatFirst.reloadApp": "Recarregar app",
  "chatFirst.removePinned": "Remover dos apps fixados",
  "chatFirst.pinTop": "Fixar app no topo",
  "chatFirst.moveUp": "Mover para cima",
  "chatFirst.moveDown": "Mover para baixo",
  "chatFirst.removeApp": "Remover app do workspace",
  "chatFirst.showMore": "Mostrar mais",
  "chatFirst.showLess": "Mostrar menos",
  "chatFirst.showMoreCount": "Mostrar mais {{count}}",
  "chatFirst.appOrderUnavailable":
    "Não foi possível salvar a ordem dos apps neste dispositivo.",
  "chatFirst.openSideSurfaces": "Abrir painéis laterais",
  "chatFirst.sideSurfaces": "Painéis laterais",
  "chatFirst.resizeSideSurface": "Redimensionar painel lateral",
  "chatFirst.closeTab": "Fechar {{name}}",
  "chatFirst.close": "Fechar",
  "chatFirst.closeOthers": "Fechar as outras",
  "chatFirst.closeToRight": "Fechar as da direita",
  "chatFirst.closeAll": "Fechar todas",
  "chatFirst.deferred": "Adiado",
  "chatFirst.openActivity": "Abrir atividade",
  "chatFirst.unavailable": "Este painel não está disponível aqui.",
  "chatFirst.browserBack": "Voltar",
  "chatFirst.browserForward": "Avançar",
  "chatFirst.browserReload": "Recarregar página",
  "chatFirst.browserAddress": "Endereço do navegador",
  "chatFirst.browserOpenExternal": "Abrir em navegador externo",
  "chatFirst.browserClose": "Fechar navegador",
  "chatFirst.browserPage": "Página do navegador",
  "chatFirst.browserInvalidUrl":
    "Digite uma URL http(s) completa para navegar.",
  "chatFirst.browserPreviewStarting": "Iniciando visualização…",
  "chatFirst.browserPreviewError": "Visualização indisponível",
  "chatFirst.appUnavailable": "Este app do workspace não está mais disponível.",
  "chatFirst.appLoadError": "Não foi possível carregar este app",
  "chatFirst.appLoading": "Carregando app",
  "chatFirst.agentActivityEyebrow": "Espaço de trabalho",
  "chatFirst.agentActivityTitle": "Atividade do agente",
  "chatFirst.agentActivityDescription":
    "Acompanhe execuções e abra uma segunda sessão ao lado deste chat.",
  "chatFirst.refreshAgentActivity": "Atualizar atividade do agente",
  "chatFirst.noAgentSessions": "Nenhuma sessão do agente ainda",
  "chatFirst.startAgentSession":
    "Inicie uma execução do agente e ela aparecerá aqui.",
  "chatFirst.watchSession": "Acompanhar",
  "chatFirst.copySessionId": "Copiar ID da sessão",
  "chatFirst.copySessionIdFor": "Copiar ID da sessão de {{name}}",
  "chatFirst.sessionIdCopied": "ID da sessão copiado",
  "chatFirst.sessionIdShort": "ID",
  "chatFirst.copied": "Copiado",
  "chatFirst.agentActivityStatusQueued": "Na fila",
  "chatFirst.agentActivityStatusRunning": "Em execução",
  "chatFirst.agentActivityStatusPaused": "Pausado",
  "chatFirst.agentActivityStatusNeedsApproval": "Precisa de aprovação",
  "chatFirst.agentActivityStatusCompleted": "Concluído",
  "chatFirst.agentActivityStatusErrored": "Precisa de atenção",
  "chatFirst.agentActivityStatusRecent": "Recente",
  "chatFirst.agentActivityStatusUnknown": "Desconhecido",
  "chatFirst.watchingSession": "Acompanhando {{name}}",
  "chatFirst.session": "sessão",
  "chatFirst.stopWatchingSession": "Parar de acompanhar a sessão",
  "chatFirst.stopWatching": "Parar de acompanhar",
  "chatFirst.watchedSession": "Sessão acompanhada",
  "chatFirst.agentsTitle": "Subagentes",
  "guided.submitProgress": "{{label}} ({{answered}} de {{total}})",
  "approval.answerPending": "Requer resposta",
  "feedback.label": "Feedback",
  "feedback.goodResponse": "Boa resposta",
  "feedback.badResponse": "Resposta ruim",
  "feedback.note": "Adicione uma nota (opcional)",
  "message.moreActions": "Mais ações",
  "message.fewerActions": "Menos ações",
  "activity.showMore": "Mostrar mais {{count}}",
  "message.editing": "Editando mensagem",
  "message.editingHint":
    "Ao enviar, o chat é bifurcado a partir desta mensagem.",
  "history.refreshFailed": "Não foi possível atualizar os chats",
  "message.forkFromHere": "Ramificar a partir daqui",
  "feedback.rate": "Avaliar resposta",
  "composer.suggestedActions": "Ações sugeridas",
  "message.runDetails": "Detalhes da execução",
  "message.creditsUsed": "Créditos usados",
  "message.cost": "Custo",
  "message.toolCalls": "Chamadas de ferramentas",
  "message.modelUsed": "Modelo usado",
  "message.detailUnavailable": "Indisponível",
  "message.notRecorded": "Não registrado",
  "message.incomplete": "Incompleto",
  "message.estimatedAmount": "{{amount}} estimado",
  "message.mixedAmount": "{{amount}} informado e estimado",
  "composer.newChatPlaceholder": "Pergunte qualquer coisa",
  "composer.replyPlaceholder": "Responder…",
  "mentions.noCommands": "Nenhum comando",
  "mentions.noMatches": "Nenhuma correspondência",
  "queue.dragToReorder": "Arraste para reordenar",
  "queue.attachedImage": "Imagem anexada",
  "queue.moveUp": "Mover para cima",
  "queue.moveDown": "Mover para baixo",
  "queue.movedToPosition": "Movido para a posição {{position}} de {{count}}",
  "queue.reorderFailed": "Não foi possível reordenar a fila. Tente novamente.",
  "composer.effort": "Esforço",
  "composer.moreModels": "Mais modelos",
  "composer.modelCost": "Custo",
  "composer.modelReasoning": "Raciocínio",
  "composer.modelSpeed": "Velocidade",
  "composer.modelRatingAria": "{{label}} {{value}} de 5",
  "composer.contextWindow": "Janela de contexto",
  "composer.tokenCount": "{{count}} tokens",
  "composer.billingBuilderCredits": "Usa créditos do Builder",
  "composer.billingProviderKey": "Cobrado na sua chave da {{provider}}",
  "composer.billingSubscription": "Usa seu plano do {{plan}}",
  "composer.modelDescription.auto": "Usa o modelo padrão",
  "composer.modelDescription.claude-opus-5-5":
    "O modelo Claude mais capaz para trabalhos complexos",
  "composer.modelDescription.gpt-6-2-sol":
    "O modelo GPT mais capaz para raciocínio complexo",
  "composer.modelDescription.gemini-4-carbon":
    "O modelo Gemini mais capaz para trabalhos complexos",
  "composer.modelDescription.claude-sonnet-5-5":
    "Velocidade e capacidade equilibradas para o dia a dia",
  "composer.modelDescription.gpt-5-6-terra":
    "Modelo GPT intermediário que equilibra custo e capacidade",
  "composer.modelDescription.claude-haiku-5-5":
    "O modelo Claude mais rápido para tarefas rápidas",
  "composer.modelDescription.gpt-6-luna":
    "Modelo GPT rápido e de menor custo para tarefas do dia a dia",
  "composer.modelDescription.gemini-4-hydrogen":
    "Modelo Gemini rápido para tarefas do dia a dia",
  "composer.modelDescription.gpt-5-4-mini":
    "Modelo GPT pequeno e de baixo custo",
  "composer.modelDescription.gpt-5-1-codex-mini":
    "Modelo GPT pequeno ajustado para código",
  "composer.modelDescription.gemini-3-5-flash-lite":
    "O modelo Gemini de menor custo para tarefas simples e de alto volume",
  "composer.modelDescription.grok-code-fast": "Modelo rápido de código da xAI",
  "composer.modelDescription.qwen3-coder":
    "Modelo de código com pesos abertos da Qwen",
  "contextRing.usedLabel": "Contexto {{percent}}% usado",
  "contextRing.untilAutoCompact": "{{tokens}} até a compactação automática",
  "contextRing.compactNow": "Compactar agora",
  "contextRing.system": "Sistema",
  "contextRing.nothingToCompact": "Tudo nesta conversa já foi compactado.",
  "contextRing.compacted": "Compactado. Vale a partir da próxima mensagem.",
  "contextRing.compactFailed": "Não foi possível compactar esta conversa.",
  "workSteps.showMoreOne": "Mostrar mais 1 etapa",
  "workSteps.showMoreOther": "Mostrar mais {{count}} etapas",
  "workSteps.moreGroups": "+{{count}} mais",
  "workSteps.moreObjects": "+{{count}}",
  "workSteps.searchedOne": "1 consulta pesquisada",
  "workSteps.searchedOther": "{{count}} consultas pesquisadas",
  "workSteps.readPagesOne": "1 página lida",
  "workSteps.readPagesOther": "{{count}} páginas lidas",
  "workSteps.fetchedOne": "1 URL obtida",
  "workSteps.fetchedOther": "{{count}} URLs obtidas",
  "workSteps.sourcesOne": "1 fonte usada",
  "workSteps.sourcesOther": "{{count}} fontes usadas",
  "workSteps.frameworkFrames": "{{count}} frames do framework",
  "workSteps.copyStackTrace": "Copiar rastreamento de pilha",
  "workSteps.readFilesOne": "1 arquivo lido",
  "workSteps.readFilesOther": "{{count}} arquivos lidos",
  "workSteps.editedOne": "1 arquivo editado",
  "workSteps.editedOther": "{{count}} arquivos editados",
  "workSteps.ranCommandsOne": "1 comando executado",
  "workSteps.ranCommandsOther": "{{count}} comandos executados",
  "workSteps.ranActionsOne": "1 ação executada",
  "workSteps.ranActionsOther": "{{count}} ações executadas",
  "workSteps.usedTool": "{{tool}} usado",
  "workSteps.failedCount": "{{count}} com falha",
  "workSteps.searching": "Pesquisando",
  "workSteps.readingPages": "Lendo páginas",
  "workSteps.fetching": "Obtendo URLs",
  "workSteps.readingFiles": "Lendo arquivos",
  "workSteps.editing": "Editando arquivos",
  "workSteps.runningCommands": "Executando comandos",
  "workSteps.runningActions": "Executando ações",
  "workSteps.sourcesUsed": "Usado: {{sources}}",
  "workSteps.sourcesSeparator": ", ",
  "workSteps.sourcesDocumentsOne": "1 página",
  "workSteps.sourcesDocumentsOther": "{{count}} páginas",
  "workSteps.sourcesWebOne": "1 página da web",
  "workSteps.sourcesWebOther": "{{count}} páginas da web",
  "workSteps.sourcesFilesOne": "1 arquivo",
  "workSteps.sourcesFilesOther": "{{count}} arquivos",
  "workSteps.sourcesSearchesOne": "1 pesquisa",
  "workSteps.sourcesSearchesOther": "{{count}} pesquisas",
  "workSteps.sourceRead": "Lido",
  "workSteps.sourceOpened": "Aberto",
  "workSteps.sourceSearched": "Pesquisado",
  "workSteps.sourceFailedRead": "Não foi possível ler {{name}}",
  "workSteps.sourceFailedOpen": "Não foi possível abrir {{name}}",
  "workSteps.sourceFailedSearch": "Não foi possível pesquisar {{name}}",
  "workSteps.sourceFailedPage": "Não foi possível ler uma página",
  "workSteps.sourceFailedFile": "Não foi possível ler um arquivo",
  "workSteps.sourceFailedWeb": "Não foi possível abrir uma página da web",
  "workSteps.sourceFailedSearchAny": "Não foi possível pesquisar",
  "composer.effortDefaultBadge": "Recomendado",
  "queue.itemBusy": "Esta mensagem será enviada depois desta resposta.",
  "queue.itemBlocked":
    "Não foi possível enviar esta mensagem. Remova-a e envie novamente.",
  "queue.orderStale": "A fila mudou. Tente novamente.",
  "tabs.moreTabs": "Mais {{count}}",
  "tabs.openChats": "Chats abertos",
  "queue.stopAndSend": "Parar e enviar",
  "queue.stopAndSendHint":
    "Interrompe a resposta atual e depois envia esta mensagem",
  "queue.sending": "Enviando…",
  "queue.sendsAfterReply": "Enviada após esta resposta",
  "commands.planNext": "Planejar a próxima mensagem",
  "composer.removePlan": "Remover plano",
  "contextRing.title": "Janela de contexto",
  "contextRing.usage": "{{used}} / {{window}} ({{percent}}%)",
  "contextRing.breakdown": "Detalhamento",
  "contextRing.freeSpace": "Espaço livre",
  "history.unread": "Não lido",
  "documentTitle.running": "Trabalhando · {{title}}",
  "documentTitle.replyReady": "Resposta pronta · {{title}}",
  "voice.dictation.recording": "Ditando",
  "voice.dictation.errors.permissionsPolicy":
    "Este app está bloqueando o acesso ao microfone pela política de permissões do navegador. Recarregue o app ou abra-o diretamente em uma aba do navegador.",
  "voice.dictation.errors.microphoneBlocked":
    "O acesso ao microfone está bloqueado. Clique no ícone de controles do site na barra de endereço, permita o microfone para este app e tente novamente.",
  "voice.dictation.errors.microphoneBlockedBySystem":
    "Seu computador está bloqueando o acesso ao microfone para este navegador. Permita nas configurações de privacidade do sistema e tente novamente.",
  "voice.dictation.errors.noMicrophone":
    "Nenhum microfone foi encontrado. Conecte um ou escolha outra entrada e tente novamente.",
  "voice.dictation.errors.microphoneBusy":
    "Seu microfone está em uso por outro app. Feche o outro app ou escolha outra entrada e tente novamente.",
  "voice.dictation.errors.startFailed":
    "Não foi possível iniciar o ditado. Tente novamente.",
  "voice.dictation.errors.speechServiceUnreachable":
    "O reconhecimento de voz não conseguiu acessar o serviço. Verifique sua conexão ou escolha outra fonte em Transcrição de voz, nas Configurações.",
  "voice.dictation.errors.noAudioCaptured":
    "O ditado parou antes de captar qualquer áudio. Outro app ou aba pode estar usando o microfone. Feche-o ou escolha outra fonte em Transcrição de voz, nas Configurações.",
  "voice.dictation.errors.speechRecognitionFailed":
    "Falha no reconhecimento de voz: {{error}}",
  "voice.dictation.errors.recordingUnsupported":
    "Seu navegador não oferece suporte à gravação de áudio. Escolha a opção do navegador em Transcrição de voz, nas Configurações.",
  "voice.dictation.errors.transcriptionFailedStatus":
    "A transcrição falhou ({{status}}). Tente novamente.",
  "voice.dictation.errors.transcriptionFailed":
    "A transcrição falhou. Verifique seu provedor em Transcrição de voz, nas Configurações.",
  "voice.dictation.errors.speechRecognitionUnsupported":
    "Seu navegador não oferece suporte ao reconhecimento de voz. Adicione uma chave de API da OpenAI nas Configurações para usar a transcrição do Whisper.",
  "voice.dictation.errors.googleRealtimeStartFailed":
    "Não foi possível iniciar a transcrição em tempo real do Google ({{status}}).",
  "voice.dictation.errors.googleRealtimeUploadFailed":
    "O envio de áudio em tempo real falhou.",
  "voice.dictation.errors.googleRealtimeFailed":
    "A transcrição em tempo real do Google falhou.",
  "voice.dictation.errors.googleRealtimeConnectionFailed":
    "A transcrição em tempo real do Google perdeu a conexão.",
  "voice.dictation.errors.googleRealtimeStreamFailed":
    "Não foi possível iniciar a transmissão em tempo real.",
  "voice.dictation.errors.googleRealtimeRecordingUnsupported":
    "Seu navegador não oferece suporte à gravação de áudio, por isso a transcrição em tempo real do Google não pode começar.",
  "voiceMode.endVoiceChat": "Encerrar conversa por voz",
  "voiceMode.placeholder": "Ouvindo…",
  "voiceMode.muteMicrophone": "Silenciar microfone",
  "voiceMode.unmuteMicrophone": "Ativar microfone",
  "voiceMode.muteSpeaker": "Silenciar alto-falante",
  "voiceMode.unmuteSpeaker": "Ativar alto-falante",
  "settingsShell.account.voiceChat": "Conversa por voz",
  "settingsShell.account.voiceChatLoadError":
    "Não foi possível carregar as configurações da conversa por voz.",
  "settingsShell.account.voiceChatSaveError":
    "Não foi possível salvar as configurações da conversa por voz.",
  "voice.dictation.cancelTranscription": "Cancelar transcrição",
  "common.noData": "Sem dados",
  "common.rowsPerPage": "Linhas por página:",
  "dashboardMode.columnResizePersonal":
    "Arraste para redimensionar só para você. Clique duas vezes para redefinir.",
  "dashboardMode.columnResizeShared": "Arraste para redimensionar para todos",
  "sessions.watchReplay": "Ver replay",
  "sqlDashboard.calloutSeverityCritical": "Crítico",
  "sqlDashboard.calloutSeverityInfo": "Informação",
  "sqlDashboard.calloutSeverityWarning": "Aviso",
  "sqlDashboard.chartPointLimitFirst":
    "Mostrando os primeiros {{shown}} de {{total}} pontos",
  "sqlDashboard.chartPointLimitLast":
    "Mostrando os últimos {{shown}} de {{total}} pontos",
  "sqlDashboard.chartPointLimitNewest":
    "Mostrando os {{shown}} pontos mais recentes de {{total}}",
  "sqlDashboard.waterfallTotal": "Total",
  "sqlDashboard.subtotalLabel": "Total",
  "sqlDashboard.waterfallSubtotal": "Subtotal",
  "sqlDashboard.waterfallIncrease": "Aumento",
  "sqlDashboard.waterfallDecrease": "Redução",
  "sqlDashboard.rowsNotDrawnNonNumericPoint":
    "Linhas não desenhadas (x ou y não numérico): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonPositiveValue":
    "Linhas não desenhadas (valor ausente, zero ou negativo): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnSelfLink":
    "Linhas não desenhadas (ligação ao mesmo nó): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnCycleLink":
    "Linhas não desenhadas (fechariam um ciclo): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonNumericValue":
    "Linhas não desenhadas (valor não numérico): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnMissingEndpoint":
    "Linhas não desenhadas (sem colunas de origem e destino): {{formattedCount}}",
  "sqlDashboard.collapseDescription": "Recolher descrição",
  "sqlDashboard.columnConditionalFormat": "Colorir pelo valor",
  "sqlDashboard.columnConditionalFormatOff": "Desativado",
  "sqlDashboard.columnConditionalFormatHigherBetter": "Maior é melhor",
  "sqlDashboard.columnConditionalFormatLowerBetter": "Menor é melhor",
  "sqlDashboard.columnConditionalFormatRules": "Regras personalizadas",
  "sqlDashboard.columnFormat": "Formato",
  "sqlDashboard.columnFormatCurrency": "Moeda",
  "sqlDashboard.columnFormatDate": "Data",
  "sqlDashboard.columnFormatDuration": "Duração (segundos)",
  "sqlDashboard.columnFormatNumber": "Número",
  "sqlDashboard.columnFormatPercent": "Porcentagem",
  "sqlDashboard.columnFormatText": "Texto simples",
  "sqlDashboard.columnHide": "Ocultar coluna",
  "sqlDashboard.columnName": "Nome da coluna",
  "sqlDashboard.columnRename": "Renomear coluna",
  "sqlDashboard.columnResize": "Redimensionar coluna",
  "sqlDashboard.columnShow": 'Mostrar "{{name}}"',
  "sqlDashboard.columnShowHidden": "Mostrar colunas ocultas",
  "sqlDashboard.drilldownChartPoints": "Pontos do gráfico",
  "sqlDashboard.metricShowRows": "Mostrar os dados deste número",
  "sqlDashboard.drilldownNextPage": "Página seguinte dos pontos do gráfico",
  "sqlDashboard.drilldownPageRange": "Exibindo {{start}}–{{end}} de {{total}}",
  "sqlDashboard.drilldownPreviousPage": "Página anterior dos pontos do gráfico",
  "sqlDashboard.expandDescription": "Expandir descrição",
  "sqlDashboard.filterSeries": "Filter",
  "sqlDashboard.funnelCompleted": "Concluíram",
  "sqlDashboard.funnelLeft": "Saíram do app",
  "sqlDashboard.funnelLeftHere": "Saíram do app aqui",
  "sqlDashboard.funnelMovedOn": "Seguiram sem nenhum dos dois",
  "sqlDashboard.funnelOptional": "Opcional",
  "sqlDashboard.funnelShown": "{{count}} viram",
  "sqlDashboard.funnelShownLabel": "Viram",
  "sqlDashboard.funnelSkipped": "Pularam",
  "sqlDashboard.hide": "Hide",
  "sqlDashboard.metricComparisonBetter": "{{comparison}} (melhor)",
  "sqlDashboard.metricComparisonDown":
    "Queda de {{change}} em relação a {{previous}}, {{period}}",
  "sqlDashboard.metricComparisonFlat":
    "Sem alteração em relação a {{previous}}, {{period}}",
  "sqlDashboard.metricComparisonNoChange": "Sem alteração",
  "sqlDashboard.metricComparisonPoints": "{{value}} p.p.",
  "sqlDashboard.metricComparisonPreviousPeriod": "o período anterior",
  "sqlDashboard.metricComparisonUp":
    "Alta de {{change}} em relação a {{previous}}, {{period}}",
  "sqlDashboard.metricComparisonVs": "em relação a {{period}}",
  "sqlDashboard.metricComparisonWorse": "{{comparison}} (pior)",
  "sqlDashboard.multiColumnSortHelp":
    "Clique para ordenar. Shift-clique para adicionar outra ordenação.",
  "sqlDashboard.noXValue": "Sem valor",
  "filters.filter": "Filtrar",
  "filters.toolbar": "Filtros",
  "filters.clear": "Limpar",
  "filters.done": "Concluir",
  "filters.back": "Voltar",
  "filters.apply": "Aplicar",
  "filters.copyLink": "Copiar link",
  "filters.linkCopied": "Link copiado",
  "filters.copyFailed": "Não foi possível copiar o link",
  "filters.activeRules": "Regras ativas: {{number}}",
  "filters.matchSentence":
    "Mostrar {{items}} que atendam a {{mode}} das regras abaixo",
  "filters.modeAll": "cada uma",
  "filters.modeAny": "alguma",
  "filters.and": "e",
  "filters.or": "ou",
  "filters.modeAllDescription": "Todas as regras precisam ser atendidas (E)",
  "filters.modeAnyDescription": "Basta uma regra ser atendida (OU)",
  "filters.switchMode": "Mudar como as regras se combinam",
  "filters.groupSentence": "Atende a {{mode}} destas regras:",
  "filters.addRule": "Adicionar regra",
  "filters.addGroup": "Adicionar grupo",
  "filters.removeRule": "Remover regra",
  "filters.removeGroup": "Remover grupo",
  "filters.removeChip": "Remover {{label}}",
  "filters.groupChip": "({{rules}})",
  "filters.noRules":
    "Nenhuma regra ainda. Adicione uma para restringir a lista.",
  "filters.fieldValue": "{{field}}: {{value}}",
  "filters.quoted": "“{{value}}”",
  "filters.chipNot": "não {{value}}",
  "filters.chipOperator": "{{operator}} {{value}}",
  "filters.chooseValue": "Escolha um valor",
  "filters.pickField": "Escolha um campo",
  "filters.searchFieldsAndValues": "Pesquisar campos e valores…",
  "filters.search": "Pesquisar…",
  "filters.fields": "Campos",
  "filters.values": "Valores",
  "filters.noFieldMatch": "Nada corresponde a “{{query}}”.",
  "filters.noValueMatch":
    "Nada se chama “{{query}}”. Os filtros só usam valores que já existem.",
  "filters.noValueMatchNoun":
    "Nenhum {{noun}} se chama “{{query}}”. Os filtros só usam {{nouns}} que já existem.",
  "filters.noOptions": "Ainda não há nada para escolher.",
  "filters.nobody": "Ninguém",
  "filters.yes": "Sim",
  "filters.no": "Não",
  "filters.typeValue": "Digite um valor",
  "filters.enterNumber": "Digite um número",
  "filters.exactDate": "Data exata",
  "filters.relativeRange": "Período relativo",
  "filters.startDate": "Data de início",
  "filters.endDate": "Data de término",
  "filters.dateBetween": "{{start}} – {{end}}",
  "filters.dateTimeFormat": "AAAA-MM-DD ou AAAA-MM-DD HH:MM",
  "filters.op.is": "é",
  "filters.op.isNot": "não é",
  "filters.op.isAnyOf": "é qualquer um de",
  "filters.op.isNoneOf": "não é nenhum de",
  "filters.op.isEmpty": "está vazio",
  "filters.op.isNotEmpty": "não está vazio",
  "filters.op.hasAnyOf": "tem qualquer um de",
  "filters.op.hasNoneOf": "não tem nenhum de",
  "filters.op.hasNone": "não tem nenhum",
  "filters.op.hasSome": "tem algum",
  "filters.op.contains": "contém",
  "filters.op.doesNotContain": "não contém",
  "filters.op.startsWith": "começa com",
  "filters.op.endsWith": "termina com",
  "filters.op.isOn": "é em",
  "filters.op.isNotOn": "não é em",
  "filters.op.isBefore": "é antes de",
  "filters.op.isAfter": "é depois de",
  "filters.op.isOnOrBefore": "é em ou antes de",
  "filters.op.isOnOrAfter": "é em ou depois de",
  "filters.op.isWithin": "está em",
  "filters.op.isBetween": "está entre",
  "filters.op.isMoreThan": "é maior que",
  "filters.op.isLessThan": "é menor que",
  "filters.op.isAtLeast": "é no mínimo",
  "filters.op.isAtMost": "é no máximo",
  "filters.date.today": "Hoje",
  "filters.date.yesterday": "Ontem",
  "filters.date.tomorrow": "Amanhã",
  "filters.date.this.day": "Hoje",
  "filters.date.this.week": "Esta semana",
  "filters.date.this.month": "Este mês",
  "filters.date.this.year": "Este ano",
  "filters.date.past": "Últimos {{duration}}",
  "filters.date.next": "Próximos {{duration}}",
  "filters.date.direction.past": "Últimos",
  "filters.date.direction.next": "Próximos",
  "filters.views.notSaved": "Não salvo",
  "filters.views.save": "Salvar",
  "filters.views.saveForMe": "Salvar para mim",
  "filters.views.saveForEveryone": "Salvar para todos",
  "filters.views.onlyYou": "Só você vê esta visualização.",
  "filters.views.everyoneSees": "Todo o workspace vê esta visualização.",
  "filters.views.update": "Atualizar",
  "filters.views.updateNamed": "Atualizar “{{name}}”",
  "filters.views.shareWithEveryone": "Compartilhar com todos",
  "filters.views.rename": "Renomear",
  "filters.views.delete": "Excluir",
  "filters.views.deleteConfirm":
    "Excluir “{{name}}”? Isso não pode ser desfeito.",
  "filters.views.cancel": "Cancelar",
  "filters.views.name": "Nome",
  "filters.views.nameTaken": "Já existe uma visualização chamada “{{name}}”.",
  "filters.views.nameRequired": "Dê um nome à visualização.",
  "filters.views.byAuthor": "por {{name}}",
  "filters.views.yours": "Suas visualizações",
  "filters.views.team": "Compartilhadas com todos",
  "filters.views.menu": "Opções de {{name}}",
  "filters.menu.title": "Filtro",
  "filters.menu.where": "Onde",
  "filters.menu.either": "ou",
  "filters.menu.both": "ambas",
  "filters.menu.allOf": "todas",
  "filters.menu.wholeGroup": "para o grupo inteiro",
  "filters.menu.everyLine": "para todas as linhas",
  "filters.menu.joinLabel": "“{{word}}” antes de {{line}}. Alterar",
  "filters.menu.theGroup": "o grupo",
  "filters.menu.nowWord": "Agora “{{word}}”",
  "filters.menu.nowWordWhole": "Agora “{{word}}” {{scope}}",
  "filters.menu.boxEither": "Grupo: basta uma",
  "filters.menu.boxAll": "Grupo: todas as linhas precisam ser verdadeiras",
  "filters.menu.addFilter": "Adicionar filtro",
  "filters.menu.addGroup": "Adicionar grupo",
  "filters.menu.addToGroup": "Adicionar ao grupo",
  "filters.menu.already": "{{field}} já é um filtro",
  "filters.menu.closeLine": "Fechar este filtro",
  "filters.menu.removeLine": "Remover filtro: {{line}}",
  "filters.menu.removed": "{{line}} removido",
  "filters.menu.cleared": "Filtros limpos",
  "filters.menu.moreFor": "Mais para {{line}}",
  "filters.menu.moreForGroup": "Mais para este grupo",
  "filters.menu.turnIntoGroup": "Transformar em grupo",
  "filters.menu.groupWith": "Agrupar {{line}} com",
  "filters.menu.takeOut": "Tirar do grupo",
  "filters.menu.takenOut": "Tirado do grupo",
  "filters.menu.ungroup": "Desagrupar",
  "filters.menu.ungrouped": "Desagrupado",
  "filters.menu.removeGroup": "Remover grupo",
  "filters.menu.duplicated": "Duplicado",
  "filters.menu.dragHandle": "Arrastar {{line}}",
  "filters.menu.dragStart": "{{line}} pego para mover",
  "filters.menu.dragOver": "{{line}}: {{place}}",
  "filters.menu.dragBefore": "antes de {{line}}",
  "filters.menu.dragEndOfList": "no fim",
  "filters.menu.dragEndOfGroup": "no fim do grupo",
  "filters.menu.dragEnd": "{{line}} solto",
  "filters.menu.dragCancel": "{{line}} voltou ao lugar",
  "filters.menu.cantMoveThere":
    "Os grupos têm no máximo dois níveis, então não pode ir para lá",
  "filters.menu.clear": "Limpar filtros",
  "filters.menu.remove": "Remover",
  "filters.menu.duplicate": "Duplicar",
  "filters.menu.none": "Sem filtros.",
  "settingsShell.appGroup.connectToYourAgent": "Conectar ao seu agente",
  "settingsShell.appGroup.connectToYourAgentDescription":
    "Mostra um prompt de um clique para abrir e controlar este app pelo Claude, ChatGPT, Codex, Cursor ou agentes CLI.",
  "settingsShell.appGroup.googleBrokerRevoke": "Revogar",
  "settingsShell.appGroup.googleBrokerAccount": "Escolher conta do Google",
  "settingsShell.appGroup.googleBrokerAllow": "Permitir listar IDs",
  "settingsShell.appGroup.googleBroker": "Acesso ao Google entre aplicativos",
  "settingsShell.appGroup.googleBrokerDescription":
    "Permita que aplicativos aprovados usem serviços do Google por meio do Dispatch.",
  "settingsShell.appGroup.googleSuiteConnect": "Conectar o Google uma vez",
  "settingsShell.appGroup.googleSuiteConnectDescription":
    "Ao conectar o Gmail ou a Agenda, os dois acessos são pedidos juntos, então a mesma conta Google funciona no Mail e na Agenda sem entrar de novo.",
  "googleServices.ready": "Pronto",
  "googleServices.allow": "Permitir",
  "googleServices.reconnect": "Reconectar",
  "googleServices.retry": "Tentar novamente",
  "googleServices.loadFailed": "Não foi possível verificar o acesso ao Google.",
  "connectAgent.pillLabel": "Conecte todos os seus agentes",
  "connectAgent.copiedLabel": "Prompt copiado",
  "connectAgent.copyFailed": "Não foi possível copiar o prompt",
  "connectAgent.menuItem": "Conectar ao seu agente",
  "connectAgent.copiedToast":
    "Prompt copiado — cole no Claude, ChatGPT, Codex ou no seu agente",
  "connectAgent.pillAriaLabel":
    "Copiar prompt para conectar este app ao seu agente",
  "approvalsTab.askBeforeRowChanges":
    "Perguntar antes que agentes alterem linhas",
  "approvalsTab.askBeforeRowChangesDescription":
    "Os agentes perguntam a você antes de alterar linhas de uma coleção.",
  "approvalsTab.askBeforeRowChangesOverridden":
    "“Sem aprovações” está ativado, então os agentes não perguntam.",
  "notifications.title": "Notificações",
  "notifications.markAllRead": "Marcar tudo como lido",
  "notifications.empty": "Nenhuma notificação ainda.",
  "notifications.browserPrompt":
    "Receba um alerta do sistema para novas notificações.",
  "notifications.enableBrowser": "Ativar",
  "notifications.dismiss": "Dispensar notificação",
  "notifications.unread_one": "{{count}} não lida",
  "notifications.unread_many": "{{count}} não lidas",
  "notifications.unread_other": "{{count}} não lidas",
  "notifications.severity.info": "Info",
  "notifications.severity.warning": "Aviso",
  "notifications.severity.critical": "Crítico",
};

export default messages;
