import type { ToolkitAgentChatTranslation } from "../types.js";

const messages: ToolkitAgentChatTranslation = {
  "settingsOrg.inviteAdminExplanation":
    "관리자만 다른 사람을 초대할 수 있습니다. 관리자에게 초대를 도와달라고 요청하거나 나도 관리자로 지정해 달라고 요청하세요.",
  "settingsOrg.onlyAdminsCanInvite": "관리자만 멤버를 초대할 수 있음",
  "settingsOrg.invitationPolicyInvalid":
    "저장된 초대 설정이 올바르지 않아 관리자만 초대할 수 있습니다. 설정을 선택해 복구하세요.",
  "settingsApiKeys.approvedOrigins": "승인된 출처",
  "settingsApiKeys.originsHint":
    "한 줄에 정확한 HTTPS 출처 하나씩 입력하세요. 비워 두면 전달이 차단됩니다. 로컬 HTTP는 허용됩니다.",
  "settingsApiKeys.invalidOrigins":
    "정확한 HTTPS 출처를 한 줄에 하나씩 입력하세요.",
  "settingsApiKeys.editOrigins": "출처 편집",
  "settingsApiKeys.originsSaved": "출처 저장됨",
  "settingsApiKeys.originsCount_one": "승인된 출처 {{count}}개",
  "settingsApiKeys.originsCount_other": "승인된 출처 {{count}}개",
  "settingsApiKeys.noApprovedOrigins": "승인된 출처 없음",
  "extensions.cancel": "취소",
  "extensions.context": "컨텍스트",
  "extensions.confirmAgentMessage": "확장 기능 메시지를 에이전트에게 보낼까요?",
  "extensions.sendToAgent": "에이전트에게 보내기",
  "auth.logOutFailed": "로그아웃하지 못했습니다",
  "block.renderUnavailable": "이 블록은 일시적으로 사용할 수 없습니다.",
  "block.loading": "블록을 불러오는 중입니다.",
  "composer.contextUrlLabel": "URL",
  "composer.contextInvalidUrl": "유효한 HTTP 또는 HTTPS URL을 입력하세요.",
  "composer.contextAttach": "첨부",
  "composer.menu.search": "검색…",
  "composer.contextPrevious": "이전",
  "composer.contextNext": "다음",
  "composer.contextLoadFailed": "컨텍스트를 불러올 수 없습니다.",
  "composer.contextLinkRequired": "링크를 입력하세요.",
  "composer.submitFailed": "제출하지 못했습니다. 다시 시도하세요.",
  "composer.buildingDesignChanges": "디자인 변경 사항 빌드 중",
  "composer.cancelSend": "취소",
  "composer.attachmentsRemainAfterSubmit":
    "메시지는 전송되었지만 첨부 파일이 남아 있습니다. 다시 보내기 전에 삭제하세요.",
  "composer.addContext": "컨텍스트 추가",
  "composer.contextActionFailed": "컨텍스트를 추가하지 못했습니다.",
  "composer.contextBack": "뒤로",
  "composer.searchContext": "컨텍스트 검색…",
  "composer.noContextResults": "일치하는 컨텍스트가 없습니다.",
  "composer.contextPending": "컨텍스트 대기 중",
  "composer.contextError": "컨텍스트 실패",
  "composer.retryContext": "{{name}} 컨텍스트 다시 시도",
  "composer.contextLimitExceeded":
    "컨텍스트가 너무 큽니다. 항목을 제거하거나 더 작은 선택 항목을 첨부하세요.",
  "activity.reasoning": "추론",
  "activity.bucketThinking": "생각",
  "activity.bucketResearch": "조사",
  "activity.bucketActions": "작업",
  "activity.bucketOther": "기타",
  "activity.groupLabel": "에이전트 활동",
  "activity.agents": "에이전트 협업",
  "activity.tasks": "에이전트 작업",
  "activity.tasksProgress": "{{total}}개 중 {{completed}}개 완료",
  "agent.started": "작업을 시작했습니다",
  "agent.resumed": "작업을 재개했습니다",
  "agent.messaged": "메시지를 보냈습니다",
  "agent.delegated": "작업을 위임했습니다",
  "agent.working": "작업 중",
  "agent.workedFor": "{{duration}} 동안 작업함",
  "agent.paused": "작업을 일시 중지했습니다",
  "agent.queued": "대기 중",
  "agent.completed": "작업을 완료했습니다",
  "agent.failed": "주의가 필요합니다",
  "agent.failureReason.failed": "완료하지 못했습니다",
  "agent.failureReason.setup": "먼저 설정이 필요합니다",
  "agent.failureReason.auth": "액세스가 거부되었습니다",
  "agent.failureReason.timeout": "응답이 너무 늦었습니다",
  "agent.failureReason.budget": "시간이 부족했습니다",
  "agent.failureReason.response": "사용할 수 있는 결과가 없습니다",
  "agent.closed": "종료했습니다",
  "approvals.noApprovals": "승인 없음",
  "approvals.noApprovalsDescription":
    "이 앱의 채팅과 외부에서 연결한 에이전트에서 묻지 않고 작업을 실행합니다. 잠긴 작업은 계속 묻고, 작업이 요구하는 경우 외부 에이전트는 계속 검토 페이지를 거칩니다.",
  "approvals.actionsTitle": "물어볼 수 있는 작업",
  "approvals.actionsDescription":
    "이 앱의 채팅에서 실행 전에 물어볼 작업을 선택하세요. Claude Code처럼 외부에서 연결한 에이전트는 '승인 없음'이 켜져 있지 않으면 계속 묻습니다.",
  "approvals.ask": "묻기",
  "approvals.dontAsk": "묻지 않기",
  "approvals.someCalls": "일부 호출에서 묻기",
  "approvals.locked": "잠김",
  "approvals.lockedReason":
    "앱에서 끌 수 없습니다. 이 작업에 승인이 필요할 때마다 묻습니다.",
  "approvals.coveredByNoApprovals":
    "'승인 없음'이 켜져 있는 동안 묻지 않습니다.",
  "approvals.saveError": "이 선택을 저장하지 못했습니다. 다시 시도하세요.",
  "approvals.loadError": "작업을 불러오지 못했습니다.",
  "approvals.retry": "다시 시도",
  "approvals.empty": "이 앱에는 승인을 요청하는 작업이 없습니다.",
  "approvals.askLabel": "{{action}} 실행 전에 묻기",
  "approval.alwaysAllow": "항상 허용",
  "approval.alwaysAllowHint":
    "이 명령과 정확히 일치하는 명령을 승인하고 항상 허용합니다",
  "approval.alwaysAllowAction": "이 작업 항상 허용",
  "approval.alwaysAllowActionHint": "승인하고 이 작업을 항상 허용합니다",
  "approval.approve": "승인",
  "approval.approved": "승인했습니다. {{tool}}을(를) 다시 실행하는 중...",
  "approval.denied": "거부했습니다. {{tool}}이(가) 실행되지 않았습니다.",
  "approval.deny": "거부",
  "approval.action": "요청한 작업",
  "approval.moreOptions": "추가 승인 옵션",
  "approval.question": "{{tool}} 실행을 승인하시겠습니까?",
  "approval.releaseSummary": "{{release}}을(를) {{environment}}에 배포",
  "approval.releaseSummaryWithoutEnvironment": "{{release}}을(를) 배포",
  "approval.edit": "수정",
  "approval.editPrompt":
    "다시 시도하기 전에 이 작업을 어떻게 바꾸고 싶은지 물어봐 주세요.",
  "approval.pending": "승인 필요",
  "approval.submit": "제출",
  "approval.other": "기타",
  "approval.otherPlaceholder": "답변을 입력하세요",
  "auth.expiredDescription":
    "세션이 만료되었을 수 있습니다. 다시 연결하려면 로그아웃한 후 다시 로그인하세요.",
  "auth.expiredTitle": "세션이 만료되었습니다",
  "auth.logIn": "로그인",
  "auth.logOut": "로그아웃",
  "auth.refreshChat": "채팅 새로고침",
  "auth.refreshDescription":
    "로그인되어 있지만 이 채팅 연결을 다시 연결해야 합니다.",
  "auth.refreshTitle": "채팅 세션을 새로고침해야 합니다",
  "auth.requiredDescription": "에이전트를 사용하려면 로그인해야 합니다.",
  "auth.requiredTitle": "인증이 필요합니다",
  "commands.available": "사용 가능한 명령",
  "commands.clear": "새 채팅 시작(현재 채팅은 기록에 유지)",
  "commands.closeHelp": "도움말 닫기",
  "commands.help": "이 명령 목록 표시",
  "commands.history": "모든 채팅 찾아보기",
  "commands.mention": "파일, 에이전트 또는 리소스 멘션",
  "commands.new": "/clear와 동일",
  "observability.promoteMustContain": "답변에 포함할 내용…",
  "observability.promoteMustContainOptional": "답변에서 확인할 선택적 텍스트…",
  "observability.promoteMustContainLabel": "승격된 평가 답변에서 확인할 텍스트",
  "observability.promoteReviewedPromptLabel":
    "수동으로 검토한 프롬프트(프로덕션에서 자동 복사되지 않음)",
  "observability.promoteNeedsContains":
    "이 실행에는 성공한 도구 호출이 없습니다. 승격하기 전에 답변에 포함할 텍스트를 입력하세요.",
  "observability.viewDetails": "세부 정보 보기",
  "observability.hideDetails": "세부 정보 숨기기",
  "observability.input": "입력",
  "observability.output": "출력",
  "observability.error": "오류",
  "observability.metadata": "메타데이터",
  "observability.notCaptured": "캡처되지 않음",
  "observability.openFullConversation": "전체 대화 열기",
  "observability.learnAboutTab": "이 탭 알아보기",
  "observability.summarizeWithAgent": "에이전트로 요약",
  "observability.regenerateSummary": "요약 다시 생성",
  "observability.summarizeWithAgentHelp":
    "에이전트가 이 스레드를 읽고 요청과 결과를 요약하며 검증된 아티팩트만 링크하도록 요청합니다.",
  "observability.regenerateSummaryHelp":
    "최신 스레드와 검증된 아티팩트를 바탕으로 에이전트에게 이 요약을 새로 작성하도록 요청합니다.",
  "observability.summarySending": "에이전트에 요청을 보내는 중…",
  "observability.summaryQueued":
    "요청이 대기열에 추가되었습니다. 에이전트가 요약을 저장하면 여기에 표시됩니다.",
  "observability.summaryFailed": "요청을 보내지 못했습니다. 다시 시도하세요.",
  "observability.summaryExpired":
    "아직 요약이 표시되지 않았습니다. 다시 시도할 수 있지만 에이전트가 계속 작업 중일 수 있습니다.",
  "onboarding.back": "뒤로",
  "onboarding.authSocialSignInLabel": "호스트에서 소셜 로그인 구성",
  "onboarding.authSocialSignInDescription":
    "Google 로그인을 사용하려면 GOOGLE_SIGN_IN_CLIENT_ID와 GOOGLE_SIGN_IN_CLIENT_SECRET 또는 GOOGLE_CLIENT_ID와 GOOGLE_CLIENT_SECRET을 설정하세요. GitHub 로그인을 사용하려면 GITHUB_CLIENT_ID와 GITHUB_CLIENT_SECRET을 설정하세요.",
  "onboarding.chooseRole": "역할 선택",
  "onboarding.customizeRole": "맞춤 설정을 시작해 보세요.",
  "onboarding.roleQuestion": "현재 역할을 가장 잘 설명하는 것은 무엇인가요?",
  "onboarding.roleHelperText":
    "이를 통해 사용자 경험을 맞춤화하는 데 도움이 됩니다",
  "onboarding.roleProduct": "프로덕트 매니저",
  "onboarding.roleDesign": "디자이너",
  "onboarding.roleDeveloper": "개발",
  "onboarding.roleMarketing": "마케팅",
  "onboarding.roleSales": "영업",
  "onboarding.roleOps": "운영",
  "onboarding.roleCreator": "콘텐츠 크리에이터",
  "onboarding.roleStudent": "학생",
  "onboarding.roleEducator": "교육자",
  "onboarding.roleIndividual": "개인",
  "onboarding.roleOther": "기타",
  "onboarding.roleOtherInputLabel": "역할을 입력해 주세요",
  "onboarding.skipForNow": "지금 건너뛰기",
  "onboarding.builderProvisionFailedDetail":
    "Builder.io 계정을 만들지 못했습니다. 다시 시도하거나 기존 계정으로 로그인하세요.",
  "onboarding.saveRoleError": "역할을 저장하지 못했습니다.",
  "onboarding.builderCreateAccount": "Builder.io 사용",
  "onboarding.builderSignInWithAccount": "Builder.io 계정으로 로그인",
  "onboarding.builderActivateDescription":
    "한 번의 클릭으로 Builder.io 계정을 생성하거나 재사용하고 무료 크레딧을 활성화합니다.",
  "onboarding.builderActiveCredits": "활성 Builder.io 무료 크레딧에 포함",
  "onboarding.builderCredits": "Builder.io 무료 크레딧에 포함",
  "onboarding.builderIncludedFreeWithAccount": "Builder.io 계정에 무료로 포함",
  "onboarding.builderMonthlyCredits": "매일 무료 크레딧 15개, 매달 최대 60개",
  "onboarding.builderIncludedFree": "무료 포함",
  "onboarding.builderMoreServices": "+ 서비스 {{count}}개 더",
  "onboarding.builderLlmCredits": "LLM 크레딧",
  "onboarding.builderLlmCreditsAndMoreServices":
    "LLM 크레딧 + 서비스 {{count}}개 더",
  "onboarding.builderAccountCreated":
    "Builder.io 계정이 생성되어 연결되었습니다.",
  "onboarding.builderIncludedServices": "포함된 서비스",
  "onboarding.builderActivateTitle": "무료 크레딧 활성화",
  "onboarding.builderAccountExistsTitle": "이미 Builder.io 계정이 있습니다",
  "onboarding.builderAccountExistsDescription":
    "계정을 사용하려면 로그인하세요.",
  "onboarding.builderActivationChecking":
    "새 계정 생성이 가능한지 확인하는 중입니다.",
  "onboarding.builderActivationUnavailable":
    "Builder.io에 연결하려면 계정을 만들거나 로그인하세요.",
  "onboarding.builderActivationUnavailableInMode":
    "Builder.io에 연결하려면 계정을 만들거나 로그인하세요.",
  "onboarding.builderActivationCheckFailed":
    "이 앱에서 새 계정을 만들 수 있는지 확인하지 못했습니다.",

  "onboarding.builderActivationDescription":
    "새 계정을 만들어 무료 크레딧을 활성화하거나 기존 계정으로 계속하세요.",
  "onboarding.builderOrgActivationDescription":
    "한 번의 클릭으로 Builder.io 계정을 만들어 조직에서 사용할 수 있도록 합니다.",
  "onboarding.builderCreateAndActivate": "생성 및 활성화",
  "onboarding.builderConsentPrefix": "Builder.io 계정을 만들면 당사의",
  "onboarding.builderTerms": "서비스 약관",
  "onboarding.builderPrivacy": "개인정보 처리방침",
  "onboarding.builderConsentAnd": "및",
  "onboarding.builderExistingAccount": "Builder.io 계정이 있어요",
  "onboarding.creditsTitle":
    "매일 무료 크레딧 15개(매달 최대 60개)로 사용해 보세요",
  "onboarding.creditsTitleClips":
    "무료 비디오 저장소와 매일 크레딧 15개(매달 최대 60개)로 사용해 보세요",
  "onboarding.creditsActivate": "무료 크레딧 활성화",
  "onboarding.creditsFinePrint":
    "이렇게 하면 무료 Builder.io 계정이 생성됩니다. 계속하면 당사의",
  "onboarding.creditsMoreInfo": "자세한 정보",
  "onboarding.creditsSubtitle":
    "Builder.io에서 이 앱을 위해 한 번의 클릭으로 LLM, Jev, 스토리지 등의 무료 크레딧을 받으세요.",
  "onboarding.creditsLearnMore": "자세히 알아보기",
  "onboarding.creditsSkip": "건너뛰기",
  "onboarding.creditsSkipConfirmTitle": "정말 건너뛰시겠습니까?",
  "onboarding.creditsSkipConfirmBody":
    "Agent-Native 앱은 대부분의 기능을 사용하려면 연결된 LLM이 필요합니다. LLM이 없으면 대부분의 기능이 작동하지 않습니다.",
  "onboarding.creditsSkipGoBack": "돌아가기",
  "onboarding.creditsSkipAnyway": "그래도 건너뛰기",
  "onboarding.creditsUseCustomKeys": "사용자 지정 키 사용",
  "onboarding.creditsUseOwnApiKeys": "내 API 키 사용",
  "onboarding.creditsAboutLabel": "무료 크레딧 정보",
  "onboarding.creditsActivating": "무료 크레딧 활성화 중",
  "onboarding.creditsActivatingTooltip":
    "Builder는 LLM, Jev, 스토리지 등을 위한 무료 크레딧을 제공하므로, 직접 키를 준비하지 않고도 이 앱의 AI 기능을 사용할 수 있습니다.",
  "onboarding.builderConnect": "Builder.io 연결",
  "onboarding.builderActivating": "Builder.io 무료 크레딧 활성화 중",
  "onboarding.builderConnecting": "Builder.io 무료 크레딧 설정 중",
  "onboarding.builderProvisioningDescription":
    "Builder.io 계정을 만들고 무료 크레딧을 활성화하고 있습니다.",
  "onboarding.builderCancelPending": "연결 상태를 확인하는 중…",
  "onboarding.builderConnectionDescription":
    "새 창에서 한 번의 클릭으로 연결을 완료하세요.",
  "onboarding.builderReadyWithCodeChanges":
    "AI 크레딧과 클라우드 코드 변경을 사용할 수 있습니다.",
  "onboarding.builderReadyCreditsOnly":
    "AI 크레딧을 사용할 수 있습니다. 클라우드 코드 편집에는 Background Agent 설정의 Builder 프로젝트가 필요합니다.",
  "onboarding.openBackgroundAgentSettings": "Background Agent 설정 열기",
  "onboarding.capability.llm.keySummary": "자체 AI 모델 연결",
  "onboarding.capability.fileStorage.keySummary": "파일 업로드 및 저장소",
  "onboarding.capability.llm.why":
    "에이전트는 언어 모델을 사용해 요청을 이해하고 답변을 작성합니다.",
  "onboarding.capability.fileStorage.why":
    "업로드한 이미지와 파일을 저장해 에이전트가 대화에서 다시 사용할 수 있도록 합니다.",
  "onboarding.fileStorage.title": "파일 업로드를 위해 저장소 연결",
  "onboarding.fileStorage.statusUnavailable": "저장소를 확인할 수 없습니다",
  "onboarding.fileStorage.description":
    "Builder.io(무료)를 사용하거나 자체 S3 호환 객체 스토리지를 구성하세요.",
  "onboarding.fileStorage.reconnectBuilder": "Builder.io 사용",
  "onboarding.fileStorage.custom": "사용자 지정 키 사용",
  "onboarding.fileStorage.setUp": "스토리지 설정",
  "onboarding.fileStorage.customDescription":
    "안정적인 공개 URL을 사용하는 S3 호환 버킷을 구성하세요.",
  "onboarding.capability.voiceInput.label": "음성 입력",
  "onboarding.capability.voiceInput.keySummary": "음성 입력",
  "onboarding.capability.voiceInput.why":
    "음성 입력은 말한 요청을 텍스트로 바꿉니다. 입력은 언제나 사용할 수 있습니다.",
  "onboarding.capability.embeddings.label": "임베딩",
  "onboarding.capability.embeddings.keySummary": "임베딩",
  "onboarding.capability.embeddings.why":
    "임베딩은 의미 검색을 개선합니다. 임베딩 없이도 키워드 검색은 작동합니다.",
  "onboarding.capability.webSearch.label": "웹 검색",
  "onboarding.capability.webSearch.keySummary": "웹 검색",
  "onboarding.capability.webSearch.why":
    "웹의 최신 공개 자료를 검색합니다. Builder 관리 검색은 포함된 Builder AI 크레딧을 사용하므로 별도의 검색 API 키가 필요하지 않습니다.",
  "onboarding.capability.systemOne.why":
    "Jev는 에이전트의 첫 모델 요청 전에 관련 도구와 스킬을 선택하도록 돕는 선택형 의사결정 모델입니다.",
  "onboarding.capability.assetsImageGeneration.label": "이미지 생성",
  "onboarding.capability.assetsImageGeneration.keySummary":
    "Builder 크레딧 또는 이미지 제공업체 키",
  "onboarding.capability.assetsImageGeneration.why":
    "이미지 생성은 브랜드에 맞는 에셋을 만드는 핵심 작업입니다.",
  "onboarding.capability.assetsVideoGeneration.label": "동영상 생성",
  "onboarding.capability.assetsVideoGeneration.keySummary": "Gemini API 키",
  "onboarding.capability.assetsVideoGeneration.why":
    "동영상 생성은 선택 사항이며 Assets의 핵심 작업은 이미지 생성입니다.",
  "onboarding.capability.clipsObjectStorage.label": "오브젝트 스토리지",
  "onboarding.capability.clipsObjectStorage.keySummary":
    "Builder 스토리지 또는 S3 호환 버킷",
  "onboarding.capability.clipsObjectStorage.why":
    "저장소 없이도 Clips를 녹화하고 미리 보고 다운로드할 수 있습니다. 영구 오브젝트 스토리지를 연결하면 여러 기기에서 녹화를 확인하고 공유할 수 있습니다.",
  "onboarding.capability.clipsTranscription.keySummary":
    "음성 텍스트 변환 제공업체 키",
  "onboarding.capability.about": "{{label}} 정보",
  "onboarding.capability.why": "{{label}}이(가) 필요한 이유",
  "onboarding.openAiKeySettings": "AI 키 설정 열기",
  "aboutAgentNative.title": "Agent-Native 정보",
  "aboutAgentNative.version": "버전",
  "aboutAgentNative.environment": "환경",
  "aboutAgentNative.build": "빌드",
  "aboutAgentNative.copyDiagnostics": "진단 정보 복사",
  "aboutAgentNative.unknown": "알 수 없음",
  "common.agent": "에이전트",
  "common.you": "사용자",
  "agentPanel.mode": "모드",
  "agentPanel.hostChatFailed": "채팅으로 보내지 못했습니다. 다시 시도하세요.",
  "agentPanel.hostChatDraft":
    "이 채팅은 초안을 보관할 수 없습니다. 채팅에 요청을 입력하세요.",
  "agentPanel.hostChatAttachments":
    "이 채팅은 이 첨부 파일을 받을 수 없습니다.",
  "agentPanel.hostChatTextOnly":
    "텍스트만 보냈습니다. 이 채팅은 첨부 파일을 받을 수 없습니다.",
  "agentPanel.uiMode": "UI",
  "agentPanel.keyScope": "키 범위",
  "agentPanel.personalKeyScope": "개인",
  "agentPanel.organizationKeyScope": "조직",
  "agentPanel.personalKeyInEffect": "개인 키를 사용 중입니다.",
  "agentPanel.organizationKeyInEffect": "조직 키를 사용 중입니다.",
  "agentPanel.sharedKeyInEffect": "공유 키를 사용 중입니다.",
  "agentPanel.useOrganizationKey": "조직 키 사용",
  "agentPanel.keyStatusUnavailable": "키 상태를 확인할 수 없습니다.",
  "agentPanel.saveScopeRoleUnavailable":
    "조직 역할을 불러오지 못해 아직 키를 저장할 수 없습니다.",
  "agentPanel.chatgptSubscriptionPopupBlocked":
    "이 사이트의 팝업을 허용한 후 다시 시도하세요.",
  "agentPanel.chatgptSubscriptionTitle": "ChatGPT 구독",
  "agentPanel.chatgptSubscriptionDescription":
    "ChatGPT 구독을 통한 실험적 Codex 액세스입니다.",
  "agentPanel.chatgptSubscriptionInUse": "사용 중",
  "agentPanel.chatgptSubscriptionConnected": "연결됨",
  "agentPanel.chatgptSubscriptionConnecting": "연결 중…",
  "agentPanel.chatgptSubscriptionReconnect": "다시 연결",
  "agentPanel.chatgptSubscriptionConnect": "ChatGPT 연결",
  "agentPanel.chatgptSubscriptionUse": "채팅에서 사용",
  "agentPanel.chatgptSubscriptionDisconnect": "연결 해제",
  "agentHostNudge.sidebarTitle": "{{agent}} 채팅 사용",
  "agentHostNudge.sidebarDescription":
    "이미 {{agent}}와 대화 중입니다. 이 앱에서 직접 작업하도록 요청하세요.",
  "agentHostNudge.promptTitle": "대신 {{agent}}에게 요청",
  "agentHostNudge.promptDescription":
    "{{agent}}에게 여기에서 만들거나 변경하도록 요청할 수 있습니다.",
  "agentHostNudge.useThisChat": "이 채팅 사용",
  "agentHostNudge.useThisPrompt": "이 입력 사용",
  "common.cancel": "취소",
  "common.collapse": "접기",
  "common.connect": "연결",
  "common.continue": "계속",
  "common.copied": "복사됨",
  "common.copy": "복사",
  "common.details": "세부 정보",
  "common.dismiss": "닫기",
  "common.dismissError": "오류 닫기",
  "common.expand": "펼치기",
  "common.loading": "불러오는 중...",
  "common.no": "아니요",
  "common.retry": "다시 시도",
  "common.chunkLoadFailed": "불러오지 못했습니다. 다시 시도해 주세요.",
  "personalization.tab": "개인화",
  "personalization.customInstructions": "맞춤 지침",
  "personalization.customInstructionsHelp":
    "개인 AGENTS.md에 저장되어 모든 대화에 적용됩니다.",
  "personalization.customInstructionsPlaceholder":
    "에이전트가 어떻게 도와주면 좋을지 입력하세요.",
  "personalization.memoryInstructions": "기억 설정",
  "personalization.memoryInstructionsHelp":
    "에이전트가 기억하거나 제외할 내용을 알려주세요.",
  "personalization.memoryInstructionsPlaceholder":
    "예: 중요한 연락처는 기억하고 일회성 심부름은 제외합니다.",
  "personalization.saved": "저장됨",
  "common.save": "저장",
  "agents.hostedAgent": "호스팅된 에이전트",
  "agents.provider": "제공업체",
  "agents.providerA2A": "A2A 에이전트 (Foundry, Gemini 또는 사용자 지정)",
  "agents.providerAnthropic": "Anthropic 관리형 에이전트",
  "agents.agentId": "에이전트 ID",
  "agents.agentIdPlaceholder": "agent_...",
  "agents.environmentId": "환경 ID",
  "agents.environmentIdPlaceholder": "env_...",
  "agents.apiBaseUrl": "API 기본 URL (선택 사항)",
  "agents.apiBaseUrlPlaceholder": "https://api.anthropic.com",
  "agents.managedAgentIncomplete":
    "Anthropic Managed Agents 필드를 입력하세요.",
  "agents.managedAgentCheck": "채팅에서 위임하면 연결을 확인합니다.",
  "agents.managedAgentSaved":
    "Anthropic Managed Agent가 저장되었습니다. 채팅에서 위임하세요.",
  "agents.cardUrl": "에이전트 카드 URL",
  "agents.cardUrlPlaceholder": "https://host.example/agent-card.json",
  "agents.authType": "인증",
  "agents.authNone": "인증 없음",
  "agents.authBearer": "Bearer 토큰",
  "agents.authClientCredentials": "OAuth 클라이언트 자격 증명",
  "agents.chooseCredential": "자격 증명 선택",
  "agents.vault": "Vault",
  "agents.tokenUrl": "토큰 URL",
  "agents.clientId": "클라이언트 ID",
  "agents.scope": "범위",
  "agents.authIncomplete": "호스팅된 에이전트 인증 필드를 완료하세요.",
  "agents.invalidUrl":
    "에이전트 URL은 HTTPS를 사용해야 하며 localhost 또는 루프백 개발 URL은 예외입니다.",
  "agents.statusReachable": "연결 가능",
  "agents.statusAuthRejected": "인증 거부됨",
  "agents.statusNoJsonRpc": "JSON-RPC 없음",
  "agents.directoryTab": "에이전트 디렉터리",
  "agents.directoryPageHint":
    "에이전트 백엔드를 찾아 워크스페이스에 연결하세요.",
  "agents.directorySearch": "공급자 검색",
  "agents.directoryProviders": "공급자",
  "agents.directoryManual": "URL로 추가",
  "agents.directoryA2A": "A2A",
  "agents.directoryManaged": "관리형 API",
  "agents.directoryFoundry": "Microsoft Foundry",
  "agents.directoryFoundryHint": "A2A로 Foundry 에이전트를 연결하세요.",
  "agents.directoryGemini": "Gemini Enterprise",
  "agents.directoryGeminiHint":
    "A2A로 Gemini Enterprise 에이전트를 연결하세요.",
  "agents.directoryAnthropic": "Anthropic 관리형 에이전트",
  "agents.directoryAnthropicHint": "Anthropic의 세션과 승인을 연결하세요.",
  "agents.directoryNoMatches": "검색과 일치하는 공급자가 없습니다.",
  "agents.directoryRegistry": "글로벌 A2A 레지스트리",
  "agents.directoryRegistryHint":
    "공개 Agent Card를 찾아 연결하기 전에 확인하세요.",
  "agents.directoryBrowse": "레지스트리 찾아보기",
  "agents.formName": "이름",
  "agents.formUrl": "URL",
  "agents.formUrlPlaceholder": "URL (예: http://localhost:8085)",
  "agents.formDescription": "설명",
  "agents.formDescriptionPlaceholder": "설명 (선택 사항)",
  "agents.formCheck": "확인",
  "agents.formAdd": "추가",
  "agents.formAdding": "추가하는 중",
  "agents.formAddAnyway": "그래도 추가",
  "agents.formRemove": "제거",
  "agents.formSaveFailed": "에이전트를 저장할 수 없습니다.",
  "agents.formAddFailed": "에이전트를 추가할 수 없습니다.",
  "agents.checkFailed": "확인 실패",
  "agents.checkFailedStatus": "확인 실패 ({{status}})",
  "agents.checkNotReachable": "연결할 수 없음",
  "agents.checkLive": "활성 · {{scheme}}",
  "agents.checkNoAuthScheme": "공개된 인증 스킴 없음",
  "agents.checkTokenRejected":
    "상대가 토큰을 거부했으므로 프로덕션에서 호출이 401을 반환합니다",
  "agents.checkTokenUnverified": "토큰을 확인할 수 없음",
  "agents.checkTokenUnverifiedReason": "토큰을 확인할 수 없음 ({{reason}})",
  "agents.checkTokenWorks": "토큰이 작동함",
  "agents.checkReadsRequireAuth": "읽기에 인증 필요",
  "agents.checkPublicSkills": "공개 스킬: {{count}}",
  "agents.unreachableHint":
    "앱이 아직 실행 중이 아닐 수 있습니다. 그래도 추가할 수 있습니다.",
  "agents.addedOneWay":
    "{{name}}을(를) 이쪽에만 추가했습니다. 등록은 단방향이므로 {{name}}에서도 이 앱을 추가해야 상대가 이 앱을 인식합니다.",
  "agents.openPeerSettings": "{{name}} 설정 열기",
  "agents.syncSecret": "앱에 시크릿 동기화",
  "agents.noSharedSecret": "아직 공유 시크릿이 설정되지 않았습니다.",
  "agents.noSharedSecretLink": "먼저 팀 페이지에서 설정하세요.",
  "agents.askOwnerSyncSecret":
    "워크스페이스 소유자에게 공유 시크릿 동기화를 요청하세요.",
  "common.saveFailed": "저장 실패",
  "common.saveFailedStatus": "저장 실패({{status}})",
  "common.saving": "저장 중...",
  "common.settings": "설정",
  "common.waiting": "대기 중...",
  "common.yes": "예",
  "composer.attachmentError": "첨부 파일을 처리할 수 없습니다.",
  "composer.dropToAttach": "놓아서 첨부",
  "composer.droppedFileError":
    "놓은 파일을 추가할 수 없습니다. 다른 형식을 사용해 보세요.",
  "composer.openDesktop": "이 채팅을 사용하려면 데스크톱 앱을 여세요.",
  "composer.removeAttachment": "{{name}} 제거",
  "composer.attachmentReadFailed": "이 파일을 읽을 수 없습니다",
  "composer.attachmentTooLarge": "파일이 8MB를 초과합니다",
  "composer.attachmentNotUtf8": "파일이 UTF-8 텍스트가 아닙니다",
  "composer.scrollToBottom": "맨 아래로 스크롤",
  "composer.skipToMessageBox": "메시지 입력란으로 이동",
  "composer.suggestedPrompts": "추천 프롬프트",
  "composer.stopResponse": "응답 중지",
  "composer.subAgentReadOnly":
    "오케스트레이터 채팅에 메시지를 보내세요. 이 하위 에이전트는 자동으로 실행됩니다",
  "commands.clearShort": "새 채팅 시작",
  "commands.newShort": "새 채팅 시작",
  "composer.activeAppContext": "활성 앱 컨텍스트",
  "composer.actMode": "실행 모드",
  "composer.add": "추가...",
  "composer.addOwnKeys": "사용자 지정 키",
  "composer.assets.closePicker": "이미지 선택기 닫기",
  "composer.assets.contextTitle": "이미지: {{title}}",
  "composer.assets.generatedImage": "생성된 이미지",
  "composer.assets.generateImage": "이미지 생성",
  "composer.assets.invalidUrl": "설정된 이미지 선택기 URL이 올바르지 않습니다.",
  "composer.assets.loadingPicker": "Assets 선택기 불러오는 중",
  "composer.assets.openPicker": "Assets 이미지 선택기 열기",
  "composer.assets.openSecurely":
    "새 탭에서 Assets를 열어 안전하게 로그인하고 이미지를 선택하세요.",
  "composer.assets.pickerTitle": "Assets 이미지 선택기",
  "composer.auto": "자동",
  "composer.builderModelCredits": "Claude, OpenAI 및 Gemini 무료 크레딧",
  "composer.chatGptSubscription": "ChatGPT 구독",
  "composer.chatgptManageUsage": "사용량 관리",
  "composer.chatgptPlanUsing": "ChatGPT 요금제 사용 중",
  "composer.closePreview": "미리보기 닫기",
  "composer.configureProviderKeys": "Anthropic, OpenAI 또는 다른 제공업체 설정",
  "composer.connectAbove": "계속하려면 위에서 AI를 연결하세요...",
  "composer.connectBuilder": "Builder.io 사용",
  "composer.connectKeys": "키 연결",
  "composer.connectAgent": "에이전트 연결",
  "composer.connectingBuilder": "Builder.io 설정 중…",
  "composer.costHigher": "높은 비용",
  "composer.costLower": "낮은 비용",
  "composer.costMedium": "중간 비용",
  "composer.createAutomation": "자동화 만들기",
  "composer.createAutomationPrefix": "자동화 만들기: ",
  "composer.createExtension": "확장 프로그램 만들기",
  "composer.createExtensionPrefix": "확장 프로그램 만들기: ",
  "composer.createSkill": "스킬 만들기",
  "composer.createSkillPrefix": "스킬 만들기: ",
  "composer.currentDraft": "현재 초안",
  "composer.defaultModel": "기본 모델",
  "composer.describeAutomation": "자동화하려는 내용을 설명하세요...",
  "composer.describeExtension": "만들려는 대화형 확장 프로그램을 설명하세요...",
  "composer.describeSchedule": "무엇을 언제 실행할지 설명하세요...",
  "composer.describeSkill": "만들려는 스킬을 설명하세요...",
  "composer.documentTooLarge":
    '"{{name}}"의 크기는 {{size}}MB입니다. 메시지 제한을 지키기 위해 {{label}}는 {{maxSize}}MB로 제한됩니다. 파일 크기를 줄이거나 더 작은 파일로 나누세요.',
  "composer.requestTooLarge":
    "이 메시지와 첨부 파일은 너무 커서 보낼 수 없습니다. 첨부 파일을 삭제하거나 메시지를 줄이세요.",
  "composer.file": "파일",
  "composer.imageModel": "이미지 모델",
  "composer.imagePreview": "이미지 미리보기",
  "composer.loadingModels": "모델 불러오는 중",
  "composer.loadingModelsProgress": "모델 불러오는 중…",
  "composer.menu.createAutomation": "자동화 만들기",
  "composer.menu.createAutomationDescription":
    "X가 발생하면 Y를 실행하는 규칙 설정",
  "composer.menu.createExtension": "확장 프로그램 만들기",
  "composer.menu.createExtensionDescription": "미니 앱 확장 프로그램 빌드",
  "composer.menu.createSkill": "스킬 만들기",
  "composer.menu.createSkillDescription": "에이전트에게 새로운 기능 가르치기",
  "composer.menu.generateImage": "이미지 생성",
  "composer.menu.generateImageDescription": "Assets 이미지 선택기 열기",
  "composer.integrations.connect": "연동 연결…",
  "composer.integrations.empty": "이 앱에서 사용할 수 있는 연동이 없습니다.",
  "composer.integrations.loadFailed": "연동을 불러오지 못했습니다.",
  "composer.integrations.manage": "연동 관리…",
  "composer.menu.integrations": "연동",
  "composer.menu.integrationsDescription": "도구와 서비스를 에이전트에 연결",
  "composer.useIntegration": "{{integration}} 사용",
  "composer.useIntegrationTools": "{{integration}} 도구 사용",
  "composer.menu.scheduleTask": "작업 예약",
  "composer.menu.scheduleTaskDescription": "일정에 따라 실행",
  "composer.menu.uploadFile": "파일 및 이미지",
  "composer.menu.searchWorkspace": "워크스페이스 검색…",
  "composer.menu.references": "참조",
  "composer.menu.referenceFile": "파일 참조",
  "composer.menu.attachToMessage": "컨텍스트 추가",
  "composer.menu.commands": "명령",
  "composer.menu.uploadFileDescription": "이미지, PDF, 텍스트/코드, JSON, CSV",
  "composer.messageAgent": "에이전트에게 메시지 보내기...",
  "composer.model": "모델",
  "composer.needsApiKey": "API 키 필요",
  "composer.pageTitle": "페이지 제목",
  "composer.pastedImageError":
    "붙여 넣은 이미지를 첨부할 수 없습니다. 다른 형식을 사용해 보세요.",
  "composer.pastedTextError": "붙여 넣은 텍스트를 첨부할 수 없습니다.",
  "composer.plan": "계획",
  "composer.previewAttachment": "{{name}} 미리보기",
  "composer.reasoning": "추론",
  "composer.reasoningEffort.auto": "자동",
  "composer.reasoningEffort.high": "높음",
  "composer.reasoningEffort.low": "낮음",
  "composer.reasoningEffort.max": "최대",
  "composer.reasoningEffort.medium": "중간",
  "composer.reasoningEffort.minimal": "최소",
  "composer.reasoningEffort.none": "없음",
  "composer.reasoningEffort.xhigh": "매우 높음",
  "composer.removeContext": "{{name}} 컨텍스트 제거",
  "composer.removeReference": "{{name}} 참조 제거",
  "composer.route": "경로",
  "composer.scheduleTask": "작업 예약",
  "composer.scheduleTaskPrefix": "반복 작업 만들기: ",
  "composer.selectedReferences": "선택한 참조",
  "composer.sendMessage": "메시지 보내기",
  "composer.select": "선택",
  "composer.selectContextFull":
    "컨텍스트가 가득 찼습니다. 다른 항목을 선택하기 전에 항목을 하나 제거하세요.",
  "composer.selectContextTooLarge":
    "이 개체는 너무 커서 컨텍스트로 추가할 수 없습니다.",
  "composer.skill.added": '"{{name}}" 스킬 추가됨',
  "composer.skill.back": "뒤로",
  "composer.skill.content": "내용",
  "composer.skill.createDescription":
    "스킬을 설명하면 에이전트가 초안을 작성합니다",
  "composer.skill.createNew": "새 스킬 만들기",
  "composer.skill.name": "스킬 이름",
  "composer.skill.review": "저장하기 전에 {{name}}의 내용을 검토하세요.",
  "composer.skill.savedAt": "저장 위치",
  "composer.skill.saveFailed": "스킬 파일을 저장하지 못했습니다",
  "composer.skill.selectedFile": "선택한 파일",
  "composer.skill.uploadDescription": "기존 SKILL.md 파일 가져오기",
  "composer.skill.uploadFailedStatus": "업로드 실패({{status}})",
  "composer.skill.uploadFile": "스킬 파일 업로드",
  "composer.upload": "업로드",
  "composer.uploadFailed": "선택한 파일을 업로드할 수 없습니다.",
  "composer.imageTooLargeToAttach":
    '"{{name}}" 파일은 {{size}} MB입니다. {{limit}} MB를 넘는 이미지는 첨부할 수 없습니다. 더 작은 이미지를 사용해 주세요.',
  "composer.imageTooManyPixelsToAttach":
    '"{{name}}" 이미지는 {{megapixels}} 메가픽셀입니다. {{limit}} 메가픽셀을 넘는 이미지는 첨부할 수 없습니다. 더 작은 이미지를 사용해 주세요.',
  "composer.fileTooLarge": "이 파일은 {{size}}MB 업로드 제한보다 큽니다.",
  "composer.sessionExpired":
    "세션이 만료되었습니다. 다시 로그인한 후 메시지를 보내세요.",
  "composer.unsupportedFileType": "지원되지 않는 파일 형식입니다.",
  "composer.uploadBuilderReconnect":
    "Builder.io 연결을 다시 설정해야 합니다. 설정에서 Builder를 다시 연결한 후 다시 시도하세요.",
  "composer.uploadUnavailable":
    "지금은 파일을 업로드할 수 없습니다. 잠시 후 다시 시도하세요.",
  "composer.uploadOffline":
    "업로드가 서버에 연결되지 못했습니다. 연결 상태를 확인한 후 다시 시도하세요.",
  "composer.submissionNotReady":
    "채팅을 아직 보낼 준비가 되지 않았습니다. 잠시 기다린 후 다시 보내세요.",
  "composer.submissionScopeChanged":
    "메시지가 전송되기 전에 이 채팅이 변경되었습니다. 다시 보내세요.",
  "composer.attachmentNotSaved": "이 채팅에 저장되지 않음",
  "composer.useAttachedContext": "첨부된 컨텍스트를 사용하세요.",
  "mentions.commands": "명령",
  "mentions.learnMore": "자세히 알아보기",
  "mentions.noResults": "결과를 찾을 수 없습니다",
  "mentions.noSkills": "사용 가능한 스킬이 없습니다",
  "mentions.skillsLoadFailed":
    "스킬을 불러오지 못했습니다. 다시 시도하려면 메뉴를 닫았다가 다시 여세요.",
  "mentions.sections.agents": "에이전트",
  "mentions.sections.connectedAgents": "연결된 에이전트",
  "mentions.sections.files": "파일",
  "mentions.sections.other": "기타",
  "mentions.keyHintClose": "esc 닫기",
  "mentions.keyHintMove": "↑↓ 이동",
  "mentions.keyHintPick": "↵ 태그",
  "mentions.skills": "스킬",
  "mentions.typeToSearch": "입력하여 검색...",
  "pastedText.characters": "{{formattedCount}}자",
  "pastedText.characters_other": "{{formattedCount}}자",
  "pastedText.lines": "{{formattedCount}}줄",
  "pastedText.lines_other": "{{formattedCount}}줄",
  "pastedText.preview": "붙여 넣은 텍스트 미리보기",
  "pastedText.remove": "붙여 넣은 텍스트 제거",
  "pastedText.title": "붙여 넣은 텍스트",
  "voice.dictation.start": "받아쓰기({{shortcut}})",
  "voice.dictation.startPlain": "받아쓰기",
  "voice.dictation.stopRecording": "녹음 중지",
  "voice.dictation.transcribing": "텍스트로 변환 중…",
  "voiceMode.errors.channelDisconnected":
    "실시간 음성 제어 채널 연결이 끊겼습니다.",
  "voiceMode.errors.connectionFailed": "실시간 음성 연결에 실패했습니다.",
  "voiceMode.errors.connectionTimedOut":
    "실시간 음성 연결 시간이 초과되었습니다.",
  "voiceMode.errors.offerFailed":
    "브라우저가 오디오 제안을 생성하지 못했습니다.",
  "voiceMode.errors.responseFailed":
    "OpenAI가 음성 응답을 완료하지 못했습니다.",
  "voiceMode.errors.sessionFailed": "실시간 음성 세션에서 오류가 발생했습니다.",
  "voiceMode.errors.unsupported":
    "이 브라우저는 실시간 음성 대화를 지원하지 않습니다.",
  "voiceMode.settings.autoLanguage": "자동",
  "voiceMode.settings.defaultMicrophone": "시스템 기본값",
  "voiceMode.settings.intelligence": "지능 수준",
  "voiceMode.settings.intelligenceLevels.balanced": "균형",
  "voiceMode.settings.intelligenceLevels.deep": "심층",
  "voiceMode.settings.intelligenceLevels.instant": "즉시",
  "voiceMode.settings.language": "언어",
  "voiceMode.settings.languages.de": "독일어",
  "voiceMode.settings.languages.en": "영어",
  "voiceMode.settings.languages.es": "스페인어",
  "voiceMode.settings.languages.fr": "프랑스어",
  "voiceMode.settings.languages.it": "이탈리아어",
  "voiceMode.settings.languages.ja": "일본어",
  "voiceMode.settings.languages.ko": "한국어",
  "voiceMode.settings.languages.pt": "포르투갈어",
  "voiceMode.settings.languages.zh": "중국어",
  "voiceMode.settings.microphone": "마이크",
  "voiceMode.settings.microphoneNumber": "마이크 {{number}}",
  "voiceMode.settings.microphoneSwitchFailed":
    "마이크를 전환할 수 없습니다. 현재 마이크는 계속 활성화되어 있습니다.",
  "voiceMode.settings.voiceChangePending":
    "새 음성은 다음에 음성 모드를 시작할 때 적용됩니다.",
  "voiceMode.settings.voiceDescriptions.alloy": "균형 잡히고 중립적",
  "voiceMode.settings.voiceDescriptions.ash": "부드럽고 자신감 있음",
  "voiceMode.settings.voiceDescriptions.ballad": "따뜻하고 표현력이 풍부함",
  "voiceMode.settings.voiceDescriptions.cedar": "명확하고 안정적",
  "voiceMode.settings.voiceDescriptions.coral": "친근하고 밝음",
  "voiceMode.settings.voiceDescriptions.echo": "명확하고 직설적",
  "voiceMode.settings.voiceDescriptions.marin": "따뜻하고 자연스러움",
  "voiceMode.settings.voiceDescriptions.sage": "차분하고 사려 깊음",
  "voiceMode.settings.voiceDescriptions.shimmer": "가볍고 활기참",
  "voiceMode.settings.voiceDescriptions.verse": "표현력이 풍부하고 다재다능함",
  "voiceMode.settings.voiceStyle": "음성 스타일",
  "transcription.builderCtaDescription":
    "무료 크레딧과 API 키 없이 더 높은 품질의 텍스트 변환을 위해 Builder.io를 사용하세요.",
  "voiceMode.googleRealtimeDescription":
    "Google 자격 증명이 설정되었습니다. 관리형 실시간 세션을 만들려면 Builder.io(무료 플랜 제공)를 사용하세요.",
  "voiceMode.serviceAccountRealtimeDescription":
    "서비스 계정 JSON이 설정되었습니다. 관리형 실시간 WebSocket 세션을 만들려면 Builder.io(무료 플랜 제공)를 사용하세요.",
  "voiceMode.builderGeminiDescription":
    "Gemini Flash-Lite 텍스트 변환과 Luna 텍스트 정리에 Builder.io를 사용하세요. Google 키가 필요하지 않습니다.",
  "voiceMode.start": "음성 채팅 시작",
  "voiceMode.status.connecting": "연결 중",
  "voiceMode.status.ending": "음성 모드 종료 중",
  "voiceMode.status.error": "음성 모드를 확인해야 합니다",
  "voiceMode.status.listening": "듣는 중",
  "voiceMode.status.speaking": "말하는 중",
  "voiceMode.status.working": "작업 중",
  "voiceMode.voiceSettings": "음성 설정",
  "duration.hourShort": "시간",
  "duration.minuteShort": "분",
  "duration.secondShort": "초",
  "empty.loadingChat": "채팅을 불러오는 중...",
  "empty.prompt": "무엇을 도와드릴까요?",
  "error.afterDuration": "{{duration}} 후 {{headline}}",
  "error.chatgptPlanUsageLimit": "ChatGPT 요금제 사용 한도에 도달했습니다.",
  "error.chatgptPlanUsageUnavailable":
    "OpenAI에서 이 ChatGPT 요금제의 사용 한도를 확인하지 못했습니다. ChatGPT 사용량을 확인하거나 다른 모델을 사용해 보세요.",
  "error.failed": "에이전트 실행이 완료되기 전에 실패했습니다.",
  "error.render": "이 콘텐츠를 표시할 수 없습니다.",
  "error.stopped": "에이전트가 완료 전에 중지되었습니다",
  "errorMessages.agentConnection":
    "에이전트 연결이 중단되었습니다. 연결을 확인한 후 다시 시도하세요.",
  "errorMessages.attachmentPasswordProtected":
    "이 PDF는 비밀번호로 보호되어 있어 읽을 수 없습니다. 비밀번호 보호를 해제하거나 관련 텍스트를 붙여넣은 후 다시 시도하세요.",
  "errorMessages.builderAuthentication":
    "Builder가 연결된 자격 증명을 거부했습니다. 설정에서 Builder.io를 다시 사용한 다음 다시 시도하세요.",
  "errorMessages.builderModelUnauthorized":
    "이 모델의 제공업체가 요청을 거부했습니다. 다른 모델을 선택한 후 다시 시도하세요.",
  "errorMessages.errorPrefix": "오류: {{message}}",
  "errorMessages.gatewayInternalError":
    "에이전트가 답변하기 전에 모델 게이트웨이에서 내부 오류가 발생했습니다. 잠시 후 다시 시도하고, 계속 발생하면 아래 오류 ID를 알려 주세요.",
  "errorMessages.modelRefusal":
    "그 요청은 도와드릴 수 없습니다. 다른 질문에 대해서는 도와드릴 수 있습니다.",
  "errorMessages.gatewayNoDetails":
    "모델 게이트웨이가 오류 세부 정보를 반환하지 않아 채팅을 복구할 수 없습니다. 잠시 후 다시 시도하고, 문제가 계속되면 새 채팅을 시작하세요.",
  "errorMessages.creditsLimitReached": "AI 크레딧 한도에 도달했습니다.",
  "errorMessages.inactivityTimeout":
    "에이전트 연결이 완료 전에 시간 초과되었습니다. 부분적으로 완료된 작업에서 계속하거나 다시 시도할 수 있습니다.",
  "errorMessages.invalidToolSchema":
    "도구 스키마가 올바르지 않아 모델이 요청 시작 전에 거부했습니다. 올바르지 않은 도구를 건너뛰고 요청을 다시 시도할 수 있습니다.",
  "errorMessages.malformedRequest":
    "모델 제공업체가 이 요청을 잘못된 형식으로 거부하여 재시도하지 않았습니다. 다시 시도하거나 문제가 계속되면 새 채팅을 시작하세요.",
  "errorMessages.requestNotRead":
    "요청이 너무 크거나 복잡해서(예: 도구가 너무 많음) 모델이 이 요청을 읽지 못했고, 재시도하지 않았습니다. 새 채팅을 시작하거나 다른 모델을 선택하세요.",
  "errorMessages.requestTooLarge":
    "이 요청은 서버 크기 제한을 초과했습니다(HTTP 413). 새 채팅을 시작하거나 큰 첨부 파일 또는 참조를 제거한 뒤 다시 시도하세요.",
  "errorMessages.capabilityUnavailable":
    "지금은 메시지를 보낼 수 없습니다. 잠시 후 다시 시도해 주세요.",
  "errorMessages.capabilityUnsupported":
    "이 앱은 저장된 프롬프트를 아직 안전하게 다시 시도할 수 없습니다. 앱을 업데이트한 뒤 다시 시도하세요.",
  "errorMessages.runInterrupted": "에이전트가 완료하기 전에 중지되었습니다.",
  "errorMessages.runFailed": "에이전트 실행이 실패했습니다.",
  "errorMessages.writeOutcomeUnknown":
    "이전 시도에서 이미 변경 사항이 저장되었을 수 있고 결과를 확인할 수 없어 쓰기 작업을 반복하기 전에 중단했습니다. 다시 시도하기 전에 저장된 내용을 확인하세요.",
  "errorMessages.runUnverified":
    "이 채팅에서 에이전트를 더 이상 추적할 수 없습니다. 에이전트가 아직 실행 중일 수 있습니다. 새로고침하여 진행 상황을 확인하세요.",
  "errorMessages.credentialStoreLookupFailed":
    "저장된 연결을 읽을 수 없습니다. 문제가 계속되면 연결을 다시 설정하세요.",
  "errorMessages.runSignedOut":
    "로그아웃되어 이 채팅에서 에이전트를 추적할 수 없습니다. 다시 로그인한 후 새로고침하세요.",
  "errorMessages.malformedRequestAttachment":
    "모델이 첨부 파일을 거부하여 이 메시지는 전송되지 않았습니다. 첨부를 제거하고 다시 시도하세요. PDF, 일반 텍스트 파일, JPEG·PNG·GIF·WebP 이미지는 직접 읽을 수 있지만 다른 형식은 업로드한 뒤 링크해야 합니다.",
  "errorMessages.invalidAttachment":
    "모델 제공업체가 이 첨부 파일을 읽지 못했습니다. 이미지는 더 작은 PNG, JPEG, GIF 또는 WebP를 사용하고, 문서는 지원되는 형식을 사용하거나 관련 텍스트를 붙여 넣으세요. URL인 경우 공개적으로 접근할 수 있고 만료되지 않았는지 확인한 뒤 다시 첨부하세요.",
  "errorMessages.noProviderConnected":
    "연결된 LLM 제공업체가 없습니다. 설정 > 에이전트 > 모델을 열고 Builder.io를 연결하거나 제공업체 키를 추가하세요.",
  "errorMessages.openBuilderSpaceSettings": "Builder 스페이스 설정 열기",
  "errorMessages.providerAuthentication":
    "모델 제공업체가 저장된 API 키를 거부했습니다. 설정 → 연동 → API 키에서 키를 업데이트한 후 다시 시도하세요.",
  "errorMessages.providerConfiguration":
    "현재 설정에서는 이 모델이 도구를 사용할 수 없습니다. 설정에서 모델을 변경한 후 다시 시도하세요.",
  "errorMessages.providerHtml": "제공업체가 HTML 오류 페이지를 반환했습니다.",
  "errorMessages.providerNetwork":
    "모델 제공업체에 연결할 수 없습니다. 연결을 확인한 후 다시 시도하세요.",
  "errorMessages.emailVerificationRequired":
    "연결된 AI 제공업체 계정 또는 스페이스에서 조건에 맞는 이메일 주소를 인증한 후 다시 시도하세요.",
  "errorMessages.providerRateLimit":
    "현재 모델 제공업체가 이 채팅의 요청 속도를 제한하고 있습니다. 잠시 후 다시 시도하세요.",
  "errorMessages.providerTransientRejection":
    "AI 제공업체가 이 요청을 일시적으로 거부했습니다. 보통 1분 이내에 해결되니 다시 시도하세요.",
  "errorMessages.startNewChat": "새 채팅 시작",
  "errorMessages.outOfCreditsUntil":
    "{{time}}까지 크레딧이 없습니다. 에이전트에게 메시지를 보내려면 크레딧이 필요합니다.",
  "errorMessages.workspaceOutOfCreditsUntil":
    "워크스페이스의 크레딧이 {{time}}까지 없습니다. 에이전트가 답하려면 크레딧이 필요합니다.",
  "errorMessages.addCreditsInBuilder": "Builder에서 크레딧 추가",
  "feedback.inaccurate": "부정확함",
  "feedback.keyboardHint": "보내려면 {{shortcut}} Enter",
  "feedback.notHelpful": "도움이 되지 않음",
  "feedback.placeholder": "무엇이 문제였는지 알려주세요…",
  "feedback.submit": "제출",
  "feedback.submitted": "피드백이 제출되었습니다",
  "feedback.thumbsDown": "싫어요",
  "feedback.thumbsUp": "좋아요",
  "feedback.tooSlow": "너무 느림",
  "feedback.reasonMisread": "요청을 잘못 이해함",
  "feedback.reasonNotDone": "완료했다고 했지만 완료되지 않음",
  "feedback.reasonWrongNumbers": "숫자가 틀림",
  "feedback.copyDetails": "세부정보 복사",
  "feedback.whatWentWrong": "무엇이 잘못되었나요?",
  "feedback.wrongTool": "잘못된 도구",
  "header.switchToCli": "CLI로 전환",
  "history.active": "활성",
  "history.empty": "아직 채팅이 없습니다",
  "history.loadOlder": "이전 채팅 불러오기",
  "history.noMatches": "일치하는 채팅이 없습니다",
  "history.open": "열기",
  "history.pinned": "고정됨",
  "history.search": "채팅 검색...",
  "history.searching": "검색 중...",
  "history.untitledChat": "채팅",
  "history.yesterday": "어제",
  "history.today": "오늘",
  "commandMenu.systemGroup": "애플리케이션",
  "share.alreadyInvited": "이미 초대됨",
  "share.notInvitedToPage": "페이지에 초대되지 않음",
  "history.mine": "내 채팅",
  "history.sharedWithYou": "나와 공유된 채팅",
  "history.showAll": "모두 보기",
  "history.showLess": "간단히 보기",
  "history.loadMore": "더 불러오기",
  "history.loadingMore": "불러오는 중...",
  "history.retry": "다시 시도",
  "history.loadFailed": "채팅을 불러올 수 없습니다",
  "history.loadMoreFailed": "채팅을 더 불러올 수 없습니다",
  "history.emptyMine": "아직 채팅이 없습니다",
  "history.emptyShared": "공유된 채팅이 없습니다",
  "history.ownedBy": "소유자: {{name}}",
  "history.accessDirect": "나와 공유된 채팅",
  "history.accessOrganization": "조직과 공유됨",
  "history.copyLink": "링크 복사",
  "history.linkCopied": "링크를 복사했어요",
  "history.copyLinkFailed": "링크를 복사하지 못했어요",
  "history.onlyYou": "나만",
  "history.hide": "내 목록에서 숨기기",
  "history.hidden": "목록에서 숨겼어요",
  "history.undo": "실행 취소",
  "history.hideFailed": "채팅을 숨기지 못했어요",
  "history.unhideFailed": "채팅을 다시 표시하지 못했어요",
  "integrations.availableSection": "사용 가능한 연동",
  "integrations.connectedSection": "연결됨",
  "integrations.goToApiKeys": "API 키로 이동",
  "integrations.goToIntegrations": "연동으로 이동",
  "integrations.lookingForApiKeys": "대신 API 키를 찾고 계신가요?",
  "integrations.lookingForProviders":
    "OAuth 또는 MCP 제공업체를 찾고 계신가요?",
  "integrations.manage": "관리",
  "integrations.recommended": "추천",
  "integrations.subtitle": "에이전트가 사용할 수 있는 도구를 연결하세요.",
  "mcpIntegrations.menuLabel": "연동",
  "mcpApps.optionalPeerRequired":
    "이 MCP 앱을 사용하려면 {{packageName}} 패키지가 필요합니다. {{installCommand}}로 설치하세요.",
  "mcpIntegrations.menuDescription": "도구와 서비스를 에이전트에 연결",
  "mcpIntegrations.title": "연동 연결",
  "mcpIntegrations.description":
    "에이전트 연동 {{count}}개를 둘러보거나 사용자 지정 연동을 추가하세요.",
  "mcpIntegrations.searchPlaceholder": "연동 검색",
  "mcpIntegrations.addYourOwn": "직접 추가",
  "mcpIntegrations.noMatches": "검색과 일치하는 연동이 없습니다.",
  "mcpIntegrations.connected": "연결됨",
  "mcpIntegrations.connectionError": "연결 오류",
  "mcpIntegrations.connectionErrorReason": "원인: {{reason}}",
  "mcpIntegrations.reconnect": "다시 연결",
  "mcpIntegrations.reconnecting": "다시 연결 중…",
  "mcpIntegrations.reconnectFailed": "다시 연결하지 못했습니다: {{error}}",
  "mcpIntegrations.configure": "구성",
  "mcpIntegrations.connect": "연결",
  "mcpIntegrations.connectWithOAuth": "연결",
  "mcpIntegrations.connecting": "연결 중…",
  "mcpIntegrations.useApiToken": "API 토큰 사용",
  "mcpIntegrations.customOAuthDefault": "OAuth로 로그인",
  "mcpIntegrations.customHeadersMode": "API 키 사용",
  "mcpIntegrations.useApiKeyInstead": "대신 API 키 사용",
  "mcpIntegrations.useOAuthInstead": "대신 OAuth 사용",
  "mcpIntegrations.connectSuggestion":
    "채팅에서 사용하려면 {{name}}을(를) 연결하세요",
  "mcpIntegrations.connectSuggestionWithApiToken":
    "채팅에서 사용하려면 API 토큰으로 {{name}}을(를) 연결하세요",
  "mcpIntegrations.dismissSuggestion": "연동 제안 닫기",
  "mcpIntegrations.backToIntegrations": "연동으로 돌아가기",
  "mcpIntegrations.customTitle": "사용자 지정 에이전트 연동 추가",
  "mcpIntegrations.configureTitle": "{{name}} 구성",
  "mcpIntegrations.presetNoAuthDescription":
    "미리 설정된 값이 입력되어 있습니다. 엔드포인트를 테스트하거나 지금 연결하세요.",
  "mcpIntegrations.presetAuthDescription":
    "미리 설정된 값이 입력되어 있습니다. 연결하기 전에 필요한 인증 정보를 추가하세요.",
  "mcpIntegrations.customDescription":
    "Streamable HTTP 또는 SSE 엔드포인트와 선택적 헤더를 붙여 넣으세요.",
  "mcpIntegrations.oauthNotice":
    "이 제공업체는 일반적으로 OAuth 설정이 필요합니다. 제공업체 문서를 따르거나, 엔드포인트가 토큰 기반 액세스를 지원하는 경우 Authorization 헤더를 추가하세요.",
  "mcpIntegrations.providerSetupRequired": "제공업체 설정 필요",
  "mcpIntegrations.providerSetupDescription":
    "먼저 {{name}}에서 필요한 설정을 완료하세요. 그런 다음 여기로 돌아와 계정을 연결하세요.",
  "mcpIntegrations.providerSetupFormDescription":
    "계정을 연결하기 전에 제공업체 설정을 완료하세요.",
  "mcpIntegrations.continueToConnect": "내 계정 연결",
  "mcpIntegrations.setupTitle": "{{name}} 연결",
  "mcpIntegrations.personal": "개인",
  "mcpIntegrations.personalConnection": "개인 연결",
  "mcpIntegrations.organization": "조직",
  "mcpIntegrations.scopeQuestion": "누가 이 연결을 사용할 수 있어야 하나요?",
  "mcpIntegrations.scopeChoiceTitle": "누가 사용하나요?",
  "mcpIntegrations.scopeChoiceDescription":
    "이 연결을 사용할 수 있는 범위를 선택하세요.",
  "mcpIntegrations.connectForMe": "나만 연결",
  "mcpIntegrations.setUpForWorkspace": "워크스페이스용으로 설정",
  "mcpIntegrations.workspaceAdminRequired":
    "워크스페이스 소유자 또는 관리자 권한이 필요합니다.",
  "mcpIntegrations.workspaceJoinRequired": "먼저 워크스페이스에 참여하세요.",
  "mcpIntegrations.personalOnlyDescription":
    "이 연동은 개인 연결만 지원합니다.",
  "mcpIntegrations.workspaceOnlyDescription":
    "이 연동은 워크스페이스 전체에 한 번만 연결되므로 내 계정에만 연결할 수 없습니다. 워크스페이스 소유자 또는 관리자가 설정할 수 있습니다.",
  "mcpIntegrations.loadingScopeMetadata": "연결 범위를 불러오는 중…",
  "mcpIntegrations.retry": "다시 시도",
  "mcpIntegrations.retrying": "다시 시도하는 중…",
  "mcpIntegrations.personalDescription": "나만 이 연결을 사용할 수 있습니다.",
  "mcpIntegrations.sharedWithWorkspace": "워크스페이스와 공유됨",
  "mcpIntegrations.organizationDescription":
    "허용된 워크스페이스 멤버가 이 연결을 사용할 수 있습니다. 제공업체 권한은 계속 적용됩니다.",
  "mcpIntegrations.serverNameRequired":
    "OAuth로 연결하기 전에 연동 이름을 입력하세요.",
  "mcpIntegrations.serverName": "연동 이름",
  "mcpIntegrations.url": "URL",
  "mcpIntegrations.fieldDescription": "설명",
  "mcpIntegrations.headers": "헤더",
  "mcpIntegrations.serverNamePlaceholder": "연동 이름",
  "mcpIntegrations.urlPlaceholder": "https://example.com/agent-integration",
  "mcpIntegrations.descriptionPlaceholder": "설명 (선택 사항)",
  "mcpIntegrations.headersPlaceholder": "Authorization: Bearer <token>",
  "mcpIntegrations.openSetupDocs": "설정 문서 열기",
  "mcpIntegrations.viewSetup": "설정 가이드 열기",
  "mcpIntegrations.test": "테스트",
  "mcpIntegrations.testing": "테스트 중…",
  "mcpIntegrations.toolsAvailable_other": "사용 가능한 도구 {{count}}개",
  "mcpIntegrations.failed": "실패",
  "mcpIntegrations.docsLabel": "{{name}} 문서 보기",
  "mcpIntegrations.catalog.context7.description":
    "에이전트 채팅에서 최신 라이브러리 문서를 가져옵니다.",
  "mcpIntegrations.catalog.context7.useCase":
    "문서, 기술 참조, API 문서, 프레임워크 가이드",
  "mcpIntegrations.catalog.sentry.description":
    "이슈, 이벤트, 디버깅 데이터를 살펴봅니다.",
  "mcpIntegrations.catalog.sentry.useCase":
    "오류 모니터링, 디버깅, 성능, 충돌 보고서",
  "mcpIntegrations.catalog.fullstory.description":
    "행동 분석을 읽고 세션 리플레이를 살펴봅니다.",
  "mcpIntegrations.catalog.fullstory.useCase":
    "제품 분석, 세션 리플레이, 정성적 행동, 사용자 조사",
  "mcpIntegrations.catalog.fullstory.setupNote":
    "FullStory MCP는 현재 베타이며, FullStory 조직 관리자가 StoryAI 기능과 Model Context Protocol 토글을 활성화해야 합니다.",
  "mcpIntegrations.catalog.amplitude.description":
    "Amplitude 제품 분석을 읽고 활용합니다.",
  "mcpIntegrations.catalog.amplitude.useCase":
    "제품 분석, 차트, 대시보드, 코호트, 실험",
  "mcpIntegrations.catalog.amplitude.setupNote":
    "Amplitude MCP는 스트리밍 HTTP를 통한 OAuth를 사용합니다. 기본 엔드포인트는 미국 데이터 레지던시용입니다. 계정에 EU 레지던시가 필요하면 Amplitude의 EU 엔드포인트를 사용하세요.",
  "mcpIntegrations.catalog.sigma.description":
    "Sigma 워크북과 대시보드를 검색, 탐색, 분석합니다.",
  "mcpIntegrations.catalog.sigma.useCase":
    "분석, 대시보드, 워크북, 데이터 탐색, 비즈니스 인텔리전스",
  "mcpIntegrations.catalog.sigma.setupNote":
    "Sigma의 MCP URL은 조직마다 다릅니다. Sigma에서 Profile > Integrations > Connect Sigma to AI tools를 열고 URL을 복사한 다음 여기에 붙여 넣으세요. Sigma MCP는 현재 검색, 메타데이터 탐색, 분석을 지원합니다. 대시보드나 워크북 생성 및 가져오기는 이 연결에서 제공되지 않습니다.",
  "mcpIntegrations.catalog.notion.description":
    "페이지와 팀 지식을 검색합니다.",
  "mcpIntegrations.catalog.notion.useCase":
    "문서, 지식 관리, 메모, 콘텐츠 작성",
  "mcpIntegrations.catalog.notion.setupNote":
    "Notion 연동은 사용자 OAuth를 사용합니다. Enterprise 워크스페이스는 연동 사용을 감사하고 클라이언트를 허용하거나 차단할 수 있습니다. 관리자 정책이 변경되면 다시 연결하세요.",
  "mcpIntegrations.catalog.granola.description":
    "회의 메모, 스크립트, 실행 항목을 검색합니다.",
  "mcpIntegrations.catalog.granola.useCase":
    "회의 메모, 녹음, 스크립트, 실행 항목, 후속 조치",
  "mcpIntegrations.catalog.granola.setupNote":
    "Granola 연동은 브라우저 OAuth를 사용합니다. 로그인된 Granola 계정을 승인하고 에이전트가 액세스할 수 있는 회의 메모와 스크립트를 검토하세요.",
  "mcpIntegrations.catalog.gong.description":
    "Gong 통화를 검색하고 계정 및 거래 인사이트를 생성합니다.",
  "mcpIntegrations.catalog.gong.useCase":
    "영업 통화, 스크립트, 거래 인사이트, 계정 요약",
  "mcpIntegrations.catalog.gong.setupNote":
    "Gong 기술 관리자가 개인 또는 공유 승인을 선택해 MCP 연동을 만들어야 합니다. 수동 등록에서는 생성된 클라이언트 ID와 시크릿을 워크스페이스 시크릿 `GONG_MCP_CLIENT_ID` 및 `GONG_MCP_CLIENT_SECRET`으로 저장하세요. 자동 등록에는 클라이언트 인증 정보가 필요하지 않습니다.",
  "mcpIntegrations.catalog.semgrep.description":
    "코드에서 보안 문제를 스캔합니다.",
  "mcpIntegrations.catalog.semgrep.useCase":
    "보안 스캔, 취약점 탐지, 코드 분석",
  "mcpIntegrations.catalog.linear.description":
    "Linear 이슈를 읽고 작성합니다.",
  "mcpIntegrations.catalog.linear.useCase":
    "프로젝트 관리, 이슈 추적, 계획, 버그 보고",
  "mcpIntegrations.catalog.apollo.description":
    "Apollo GTM 데이터를 검색, 보강, 관리합니다.",
  "mcpIntegrations.catalog.apollo.useCase":
    "잠재 고객 발굴, 데이터 보강, 연락처, 시퀀스, 계정 조사",
  "mcpIntegrations.catalog.apollo.setupNote":
    "Apollo MCP는 사용자 OAuth를 사용하며 Apollo API 키가 필요하지 않습니다. Apollo 요금제 권한, 크레딧, 제공업체의 모델 학습 제한은 계속 적용됩니다.",
  "mcpIntegrations.catalog.commonRoom.description":
    "구매자 신호, 연락처, 조직을 조사합니다.",
  "mcpIntegrations.catalog.commonRoom.useCase":
    "구매자 인텔리전스, 제품 신호, 구매 의도, 연락처 보강",
  "mcpIntegrations.catalog.commonRoom.setupNote":
    "Common Room MCP는 사용자별 OAuth를 사용하며 승인한 사용자의 워크스페이스 역할을 따릅니다. 관리자가 인스턴스에서 MCP 연결을 활성화해야 할 수 있습니다.",
  "mcpIntegrations.catalog.exa.description":
    "Exa로 웹을 검색하고 페이지를 가져옵니다.",
  "mcpIntegrations.catalog.exa.useCase":
    "웹 검색, 조사, 코드 검색, 페이지 가져오기",
  "mcpIntegrations.catalog.exa.setupNote":
    "Exa의 원격 MCP 엔드포인트는 키 없이 기본 무료 사용을 지원합니다. 더 높은 한도나 추가 도구가 필요하면 제공업체의 헤더 구성을 통해 Exa API 키를 추가하세요.",
  "mcpIntegrations.catalog.supabase.description":
    "데이터, 인증, 백엔드 서비스를 관리합니다.",
  "mcpIntegrations.catalog.supabase.useCase":
    "데이터베이스, 인증, 스토리지, 엣지 함수",
  "mcpIntegrations.catalog.neon.description":
    "서버리스 Postgres 프로젝트를 다룹니다.",
  "mcpIntegrations.catalog.neon.useCase":
    "데이터베이스 관리, 서버리스 Postgres, 데이터 스토리지",
  "mcpIntegrations.catalog.stripe.description":
    "결제, 구독, 고객을 관리합니다.",
  "mcpIntegrations.catalog.stripe.useCase":
    "결제, 구독, 청구서 발행, 고객 관리",
  "mcpIntegrations.catalog.atlassian.description":
    "Jira 이슈와 Confluence 콘텐츠를 읽고 작성합니다.",
  "mcpIntegrations.catalog.atlassian.useCase":
    "프로젝트 관리, 이슈 추적, 문서, 팀 협업",
  "mcpIntegrations.catalog.atlassian.setupNote":
    "Atlassian 관리자에게 Clips 앱 도메인을 허용하고 Jira 사이트에 대해 읽기, 쓰기, 검색 권한으로 Rovo/MCP를 활성화해 달라고 요청하세요.",
  "mcpIntegrations.catalog.cloudflare.description":
    "Cloudflare 연동을 통해 Cloudflare 서비스를 검색하고 운영합니다.",
  "mcpIntegrations.catalog.cloudflare.useCase":
    "DNS, Workers, 도메인, 보안, 관측성, 플랫폼 API",
  "mcpIntegrations.catalog.cloudflare.setupNote":
    "Cloudflare의 관리형 연동 디렉터리에는 광범위한 API 연동과 함께 제품별 연동이 있습니다. 범위를 검토하고 워크플로에 맞는 가장 좁은 엔드포인트를 선택하세요.",
  "mcpIntegrations.catalog.grafana.description":
    "Grafana Cloud 메트릭, 로그, 관측성 데이터를 쿼리합니다.",
  "mcpIntegrations.catalog.grafana.useCase":
    "관측성, 메트릭, 로그, 트레이스, 대시보드",
  "mcpIntegrations.catalog.grafana.setupNote":
    "Grafana Cloud MCP는 공개 미리보기 단계이며 Grafana Cloud Assistant MCP 액세스가 필요합니다. 호스팅된 Grafana Cloud 전용이며, 자체 호스팅 Grafana에는 로컬 MCP 서버가 필요합니다.",
  "mcpIntegrations.catalog.gitlab.description":
    "GitLab 프로젝트, 이슈, 병합 요청을 읽고 관리합니다.",
  "mcpIntegrations.catalog.gitlab.useCase":
    "저장소, 이슈, 병합 요청, CI/CD, 코드 분석",
  "mcpIntegrations.catalog.gitlab.setupNote":
    "GitLab 연동은 현재 베타입니다. GitLab.com에서는 최상위 그룹 관리자가 연동 액세스를 허용해야 OAuth를 완료할 수 있습니다. 자체 관리형 인스턴스에는 이에 해당하는 인스턴스 설정이 있습니다.",
  "mcpIntegrations.catalog.figma.description":
    "Figma 디자인 컨텍스트와 캔버스 작업을 에이전트로 가져옵니다.",
  "mcpIntegrations.catalog.figma.useCase":
    "디자인 파일, 컴포넌트, 변수, 디자인 시스템, 캔버스",
  "mcpIntegrations.catalog.figma.setupNote":
    "Figma 연동은 Figma 연동 카탈로그에 등록된 클라이언트만 허용하므로 아직 Agent-Native에서 이 원격 엔드포인트에 연결할 수 없습니다. 파일 및 노드 컨텍스트를 읽으려면 개인 액세스 토큰과 함께 Figma REST API 대체 방식을 사용하세요. Figma가 Agent-Native를 승인할 때까지 캔버스 작업은 사용할 수 없습니다.",
  "mcpIntegrations.catalog.canva.description":
    "Canva 디자인과 에셋을 검색, 생성, 업데이트합니다.",
  "mcpIntegrations.catalog.canva.useCase":
    "디자인, 템플릿, 에셋, 브랜드 키트, 내보내기, 협업",
  "mcpIntegrations.catalog.canva.setupNote":
    "Canva 연동은 사용자별 OAuth를 사용하며 클라이언트가 Canva의 canva.com 및 canva.ai 도메인을 허용해야 합니다. 연결하기 전에 Canva 연동 문서에서 현재 리디렉션 및 클라이언트 설정을 확인하세요.",
  "mcpIntegrations.catalog.vercel.description":
    "Vercel 문서를 검색하고 프로젝트, 배포, 로그를 살펴봅니다.",
  "mcpIntegrations.catalog.vercel.useCase":
    "배포, 프로젝트, 로그, 도메인, 호스팅, 문서",
  "mcpIntegrations.catalog.vercel.setupNote":
    "Vercel 연동은 검토 및 승인된 AI 클라이언트만 허용합니다. 일반 프레임워크 연결이 작동하려면 먼저 Agent-Native가 Vercel의 지원 클라이언트 목록에 추가되어야 합니다.",
  "mcpIntegrations.catalog.github.description":
    "저장소, 이슈, 풀 리퀘스트, 코드 컨텍스트를 읽습니다.",
  "mcpIntegrations.catalog.github.useCase":
    "저장소, 이슈, 풀 리퀘스트, 코드, 엔지니어링 분석",
  "mcpIntegrations.catalog.github.setupNote":
    "GitHub의 로그인 제공업체는 앱이 스스로 등록하도록 허용하지 않으므로 연결 버튼으로는 OAuth를 완료할 수 없습니다. 대신 GitHub 개인 액세스 토큰으로 연결하세요. 조직에서 OAuth App Access Policies를 적용할 수 있다는 점도 참고하세요.",
  "mcpIntegrations.catalog.slack.description":
    "Slack 연동을 통해 Slack 대화를 검색하고 워크스페이스 작업을 수행합니다.",
  "mcpIntegrations.catalog.slack.useCase":
    "메시지, 채널, 사람, 회사 기억, 워크플로",
  "mcpIntegrations.catalog.slack.setupNote":
    "Slack 연동에는 고정된 앱 ID가 있는 등록된 Slack 앱이 필요합니다. 동적 클라이언트 등록은 지원되지 않으며 Slack Marketplace 앱 또는 내부 앱만 연결할 수 있습니다. Agent-Native 워크플로에는 Slack의 관리형 메시징 OAuth 흐름을 사용하세요.",
  "mcpIntegrations.catalog.asana.description":
    "Asana 작업, 프로젝트, 작업 그래프 데이터를 검색하고 관리합니다.",
  "mcpIntegrations.catalog.asana.useCase":
    "작업, 프로젝트, 포트폴리오, 계획, 작업량",
  "mcpIntegrations.catalog.asana.setupNote":
    "Asana의 에이전트 연동에는 미리 등록된 OAuth 앱이 필요하며 동적 클라이언트 등록은 지원되지 않습니다. 연결하기 전에 Asana 앱 클라이언트를 구성하세요.",
  "mcpIntegrations.catalog.hubspot.description":
    "HubSpot 연동을 통해 HubSpot CRM 레코드를 검색하고 업데이트합니다.",
  "mcpIntegrations.catalog.hubspot.useCase":
    "CRM, 연락처, 회사, 거래, 티켓, 고객 분석",
  "mcpIntegrations.catalog.hubspot.setupNote":
    "워크스페이스 소유자가 HubSpot MCP Auth App을 설정한 뒤 각 사용자가 자신의 HubSpot 계정을 연결합니다.",
  "mcpIntegrations.hubspot.setupTitle": "HubSpot MCP 설정",
  "mcpIntegrations.hubspot.dialogDescription":
    "워크스페이스 소유자가 HubSpot MCP를 한 번 설정합니다. 이후 각 구성원이 자신의 계정을 연결합니다.",
  "mcpIntegrations.hubspot.workspaceSetupStatus":
    "워크스페이스 설정이 필요합니다",
  "mcpIntegrations.hubspot.setupChecking": "워크스페이스 설정 확인 중…",
  "mcpIntegrations.hubspot.setupUnavailable": "설정 상태를 확인할 수 없습니다",
  "mcpIntegrations.hubspot.setupUnavailableDescription":
    "워크스페이스 OAuth 설정을 확인하지 못했습니다. 다시 시도하세요.",
  "mcpIntegrations.hubspot.ownerSetupDescription":
    "HubSpot MCP Auth App을 만든 다음 Agent-Native settings → API keys에서 클라이언트 ID와 시크릿을 추가하세요.",
  "mcpIntegrations.hubspot.memberSetupDescription":
    "워크스페이스 소유자에게 HubSpot MCP Auth App을 만들고 Agent-Native settings → API keys에 클라이언트 ID와 시크릿을 추가해 달라고 요청하세요. 설정 후 본인의 HubSpot 계정을 연결할 수 있습니다.",
  "mcpIntegrations.hubspot.noWorkspaceDescription":
    "HubSpot MCP를 연결하려면 먼저 워크스페이스에 참여하세요.",
  "mcpIntegrations.hubspot.configureWorkspaceCredentials":
    "워크스페이스 자격 증명 추가",
  "mcpIntegrations.hubspot.refreshSetupStatus": "다시 확인",
  "mcpIntegrations.hubspot.retrySetupStatus": "다시 시도",
  "mcpIntegrations.catalog.pylon.description":
    "Pylon 지원 데이터를 검색하고 업데이트합니다.",
  "mcpIntegrations.catalog.pylon.useCase":
    "고객 지원, 이슈, 계정, 연락처, 대화",
  "mcpIntegrations.catalog.pylon.setupNote":
    "연결하기 전에 해당 사용자에 대해 Pylon MCP 액세스를 활성화하고 Pylon에서 MCP 서버를 켜세요. Pylon에는 Member 또는 Admin 시트가 필요하며 사용자 OAuth만 사용합니다.",
  "mcpIntegrations.catalog.intercom.description":
    "대화와 고객 지원 지식을 검색합니다.",
  "mcpIntegrations.catalog.intercom.useCase":
    "고객 지원, 대화, 연락처, 도움말 센터 콘텐츠",
  "mcpIntegrations.catalog.intercom.setupNote":
    "Intercom 연동은 OAuth를 사용하며 미국에서 호스팅되는 워크스페이스에서 사용할 수 있습니다. 승인 중에 워크스페이스 리전과 요청된 범위를 확인하세요.",
  "mcpIntegrations.catalog.monday.description":
    "보드, 항목, 팀 워크플로를 다룹니다.",
  "mcpIntegrations.catalog.monday.useCase":
    "업무 관리, 보드, 프로젝트, 작업, 팀 운영",
  "mcpIntegrations.catalog.monday.setupNote":
    "monday.com 연동은 Streamable HTTP를 통한 OAuth를 사용합니다. 승인 중에 공유할 워크스페이스와 권한을 선택하세요.",
  "mcpIntegrations.catalog.webflow.description":
    "Webflow 사이트와 콘텐츠를 읽고 업데이트합니다.",
  "mcpIntegrations.catalog.webflow.useCase":
    "웹사이트, CMS, 사이트 콘텐츠, 게시, 디자인 워크플로",
  "mcpIntegrations.catalog.webflow.setupNote":
    "Webflow 연동은 OAuth를 사용합니다. Designer 기능을 사용하면 승인 중에 Webflow의 Bridge App이 설치될 수 있습니다. Data API 액세스는 별도로 제공됩니다.",
  "mcpIntegrations.catalog.paypal.description":
    "PayPal 결제, 청구서, 커머스 데이터를 다룹니다.",
  "mcpIntegrations.catalog.paypal.useCase": "결제, 청구서, 거래, 판매자 운영",
  "mcpIntegrations.catalog.paypal.setupNote":
    "PayPal은 원격 에이전트 연동을 위한 OAuth 검색 및 로그인을 제공합니다. Agent-Native는 현재 운영 중인 /sse 엔드포인트를 사용합니다. 승인하기 전에 판매자 권한을 검토하세요.",
  "mcpIntegrations.catalog.box.description":
    "Box에서 파일과 폴더를 검색하고 관리합니다.",
  "mcpIntegrations.catalog.box.useCase":
    "파일, 폴더, 엔터프라이즈 콘텐츠, 검색, 협업",
  "mcpIntegrations.catalog.box.setupNote":
    "Box 연동은 베타이며 관리자가 활성화해야 합니다. 사용자 지정 클라이언트에는 Box Integration Credentials, 리디렉션 URI, 승인된 범위도 필요합니다.",
  "mcpIntegrations.catalog.builder.description":
    "Builder Publish 및 Hybrid Space 콘텐츠를 검색합니다.",
  "mcpIntegrations.catalog.builder.useCase":
    "콘텐츠 모델, 페이지, 항목, Publish 및 Hybrid Spaces",
  "mcpIntegrations.catalog.builder.setupNote":
    "Builder CMS MCP는 동적 클라이언트 등록과 함께 OAuth를 사용합니다. Publish 또는 Hybrid Spaces에만 연결되며, 승인 과정에서 Space를 선택하라는 요청이 표시됩니다.",
  "mcpIntegrations.catalog.netlify.description":
    "Netlify 사이트와 배포를 살펴보고 운영합니다.",
  "mcpIntegrations.catalog.netlify.useCase":
    "사이트, 배포, 빌드, 도메인, 호스팅 운영",
  "mcpIntegrations.catalog.netlify.setupNote":
    "Netlify는 지원되는 클라이언트를 위한 원격 연동 설정을 문서로 제공합니다. OAuth를 완료하기 전에 사이트 및 팀 권한을 검토하세요.",
  "mcpIntegrations.catalog.zapier.description":
    "도구를 수천 개의 앱 작업에 연결합니다.",
  "mcpIntegrations.catalog.zapier.useCase":
    "자동화, 워크플로, 앱 작업, 서비스 간 작업",
  "mcpIntegrations.catalog.zapier.setupNote":
    "Zapier의 에이전트 연동은 목록에 없는 클라이언트에 대해 사용자가 만든 연결과 토큰을 사용합니다. Zapier에서 연결을 만든 다음 생성된 Bearer 토큰을 헤더 필드에 붙여 넣으세요.",
  "mcpIntegrations.auth.none": "인증 없음",
  "mcpIntegrations.auth.headers": "헤더",
  "mcpIntegrations.auth.oauth": "OAuth",
  "mcpIntegrations.status.beta": "베타",
  "mcpIntegrations.status.setupRequired": "제공업체 설정",
  "mcpIntegrations.status.clientRestricted": "승인된 클라이언트 전용",
  "mcpIntegrations.status.verified": "확인됨",
  "mcpIntegrations.status.preflightOnly": "사전 점검 전용",
  "mcpIntegrations.status.restricted": "제한됨",
  "connection.connecting": "연결 중…",
  "connection.notNow": "지금은 안 함",
  "connection.failed": "연결 실패",
  "connection.adminRequired":
    "이 서비스를 연결하려면 워크스페이스 관리자에게 요청하세요.",
  "limit.account": "계정",
  "limit.descriptionAll":
    "에이전트가 사용 가능한 모든 단계를 소진했습니다. 새 차례에서 계속하거나 먼저 {{scope}} 한도를 높이세요.",
  "limit.descriptionWithCount":
    "에이전트가 {{formattedCount}}단계를 사용했습니다. 새 차례에서 계속하거나 먼저 {{scope}} 한도를 높이세요.",
  "limit.descriptionWithCount_other":
    "에이전트가 {{formattedCount}}단계를 사용했습니다. 새 차례에서 계속하거나 먼저 {{scope}} 한도를 높이세요.",
  "limit.keepGoing": "계속 진행",
  "limit.maxSteps": "최대 단계 수",
  "limit.namedOrganization": "{{organization}} 조직",
  "limit.organization": "조직",
  "limit.ownerOnly": "조직 소유자와 관리자만 이 한도를 변경할 수 있습니다.",
  "limit.reached": "단계 한도에 도달했습니다",
  "limit.saveAndContinue": "저장하고 계속",
  "message.actions": "메시지 작업",
  "message.copyMessage": "메시지 복사",
  "message.copyRequestId": "요청 ID 복사",
  "message.usage": "사용량",
  "message.usageLoading": "사용량 불러오는 중…",
  "message.usageUnavailable": "사용량을 사용할 수 없음",
  "message.usageNotRecorded": "사용량이 기록되지 않음",
  "message.usageIncomplete":
    "일부 사용량을 분류할 수 없어 합계가 숨겨졌습니다.",
  "message.usageReportedCost": "비용 {{amount}}",
  "message.usageEstimatedCost": "예상 비용 {{amount}}",
  "message.usageBuilderCredits": "사용한 Builder 크레딧 {{amount}}",
  "message.usageEstimatedBuilderCredits": "예상 Builder 크레딧 {{amount}}",
  "message.usageMixedCost": "보고된 비용과 예상 비용 {{amount}}",
  "message.usageMixedBuilderCredits":
    "보고된 Builder 크레딧과 예상 Builder 크레딧 {{amount}}",
  "message.requestIdUnavailable": "요청 ID를 사용할 수 없음",
  "message.unavailable":
    "이 대화에서 해당 메시지를 더 이상 사용할 수 없습니다.",
  "message.navigationUnavailable": "대화 탐색을 사용할 수 없습니다.",
  "message.edit": "메시지 편집",
  "message.forkChat": "채팅 분기",
  "message.mobileInteractiveTitle": "인터랙티브 콘텐츠",
  "message.mobileInteractiveDescription":
    "이 인터랙티브 뷰는 웹 채팅에서 사용할 수 있지만, 아직 네이티브 채팅에서는 사용할 수 없습니다.",
  "message.missingFinal":
    "에이전트가 최종 메시지를 보내지 않고 중지되었습니다. 계속하도록 요청하거나 다시 시도하세요.",
  "message.messages": "메시지",
  "message.nextBranch": "다음 분기",
  "message.noRestoreRun": "이 메시지에는 복원할 실행 기록이 없습니다.",
  "message.previousBranch": "이전 분기",
  "message.regenerate": "응답 다시 생성",
  "message.restoreFailed": "복원 실패({{status}}).",
  "message.restoreQuestion": "여기로 복원하시겠습니까?",
  "message.revertChanged": "변경됨",
  "message.revertAdded": "복원됨",
  "message.revertRemoved": "삭제됨",
  "message.revertBoard": "캔버스가 변경됩니다",
  "message.revertSettings": "디자인 설정이 변경됩니다",
  "message.revertByAgent": "에이전트 편집",
  "message.revertByUser": "직접 편집",
  "message.revertPreviewFailed": "변경 사항을 불러올 수 없습니다.",
  "message.revertQuestion":
    "이 지점으로 되돌릴까요? 이후 변경 사항은 사라집니다.",
  "message.restoreRequestFailed": "복원 요청에 실패했습니다.",
  "message.historyUnavailable": "변경 기록을 불러올 수 없습니다.",
  "message.threadNotFound":
    "이 채팅 스레드는 더 이상 사용할 수 없습니다. 새 채팅을 시작하거나 예상치 못한 문제라면 다시 시도하세요.",
  "message.restoring": "복원 중...",
  "message.revertHere": "여기로 되돌리기",
  "message.revertToBeginning": "처음으로 되돌리기",
  "message.sentAt": "{{time}}에 전송",
  "contextMeter.ariaLabel":
    "컨텍스트 {{percent}}%, 총 {{totalTokens}}{{breakdown}}. 컨텍스트 X-Ray를 엽니다.",
  "contextMeter.breakdown":
    ": 시스템 {{systemTokens}} + 대화 {{conversationTokens}}",
  "contextMeter.summary": "컨텍스트 {{percent}}% · {{totalTokens}}",
  "contextMeter.summaryBreakdown":
    "(시스템 {{systemTokens}} + 대화 {{conversationTokens}})",
  "contextXray.advisory": "참고",
  "contextXray.conversation": "대화 {{count}}개",
  "contextXray.currentStatus": "현재 상태",
  "contextXray.estimated": "추정",
  "contextXray.estimatedPrefix": " 추정",
  "contextXray.estimatedSuffix": " · 추정",
  "contextXray.evict": "제거",
  "contextXray.evicted": "제거됨 {{count}}개",
  "contextXray.evictSegment": "세그먼트 제거",
  "contextXray.framework": "프레임워크",
  "contextXray.free": "여유 {{count}}개",
  "contextXray.governance.inherited": "상속됨",
  "contextXray.governance.required": "필수",
  "contextXray.governance.user": "내 컨텍스트",
  "contextXray.groups.conversation": "대화",
  "contextXray.groups.evicted": "제거됨",
  "contextXray.groups.filesRead": "읽은 파일",
  "contextXray.groups.pinned": "고정됨",
  "contextXray.groups.taskInstructions": "작업 및 지침",
  "contextXray.groups.thinking": "생각",
  "contextXray.groups.toolResults": "도구 결과",
  "contextXray.inspect": "{{name}} 검사",
  "contextXray.list": "목록",
  "contextXray.loading": "컨텍스트 불러오는 중...",
  "contextXray.map": "지도",
  "contextXray.messageIndex": "메시지 인덱스",
  "contextXray.noActiveSegments": "활성 세그먼트 없음",
  "contextXray.panelTitle": "컨텍스트 X-Ray",
  "contextXray.partIndex": "파트 인덱스",
  "contextXray.pin": "고정",
  "contextXray.pinned": "고정됨 {{count}}개",
  "contextXray.pinSegment": "세그먼트 고정",
  "contextXray.protectedDescription":
    "이 세그먼트는 현재 차례의 일부이므로 아직 제거할 수 없습니다.",
  "contextXray.protectedDuringTurn": "현재 차례 동안 보호됨",
  "contextXray.recordEvictionIntent": "제거 의도 기록",
  "contextXray.restore": "복원",
  "contextXray.restoreSegment": "세그먼트 복원",
  "contextXray.segment": "세그먼트",
  "contextXray.showList": "컨텍스트 목록 표시",
  "contextXray.showMap": "컨텍스트 지도 표시",
  "contextXray.status.active": "활성",
  "contextXray.status.evicted": "제거됨",
  "contextXray.status.pinned": "고정됨",
  "contextXray.status.protected": "보호됨",
  "contextXray.status.summarized": "요약됨",
  "contextXray.system": "시스템 {{count}}개",
  "contextXray.systemOrdered": "시스템 · 순서 고정, 제거 불가",
  "contextXray.tokens": "토큰",
  "contextXray.tokensShare": "토큰 · {{share}}%",
  "contextXray.unpin": "고정 해제",
  "contextXray.unpinSegment": "세그먼트 고정 해제",
  "plan.act": "실행",
  "plan.implement": "구현",
  "plan.ready": "계획 준비 완료",
  "plan.switchToAct": "실행 모드로 전환",
  "queue.count": "{{count}}개 대기 중",
  "queue.label": "대기 중인 메시지",
  "queue.followUp": "후속 메시지 보내기...",
  "queue.followUpWithCount": "{{count}}개 대기 중 — 후속 메시지 보내기...",
  "queue.remove": "대기열에서 제거",
  "queue.sendNow": "지금 보내기",
  "queue.sendNowHint": "에이전트의 다음 단계에서 이 메시지를 보냅니다",
  "queue.sendNext": "다음에 보내기",
  "queue.sendNextHint": "현재 응답이 끝난 후 보내기",
  "queue.moreActions": "추가 작업",
  "recovery.connectingBuilder": "Builder.io 설정 중",
  "recovery.copyDebug": "디버그 정보 복사",
  "recovery.copyFailed": "복사 실패",
  "recovery.leaseLost":
    "서버가 에이전트 실행을 추적할 수 없어 실행이 중지되었습니다. 저장하지 않은 결과가 누락되었을 수 있습니다.",
  "recovery.leaseAttachmentUnavailable":
    "원래 메시지의 파일을 사용할 수 없습니다. 계속하려면 새 메시지에 해당 파일을 첨부하세요.",
  "recovery.continueUnavailable":
    "이 실행은 더 이상 계속할 수 없습니다. 계속하려면 메시지를 보내세요.",
  "errorMessages.invalidAttachmentNamed":
    "모델 제공업체가 {{name}}을(를) 읽지 못했습니다. 이미지는 더 작은 PNG, JPEG, GIF 또는 WebP를 사용하고, 문서는 지원되는 형식을 사용하거나 관련 텍스트를 붙여 넣으세요. URL인 경우 공개적으로 접근할 수 있고 만료되지 않았는지 확인한 뒤 다시 첨부하세요.",
  "recovery.resendVerificationEmail": "앱 계정 인증 이메일 다시 보내기",
  "recovery.sendingVerificationEmail": "보내는 중...",
  "recovery.verificationEmailRequested":
    "인증 이메일을 요청했습니다. 받은편지함과 스팸 폴더를 확인하세요.",
  "recovery.verificationEmailFailed":
    "인증 이메일을 요청하지 못했습니다. 다시 시도하세요.",
  "recovery.retryWithoutAttachment": "첨부 파일 없이 다시 시도",
  "recovery.retryAttachmentUnavailable":
    "이 요청에는 다시 시도할 수 없는 파일이 포함되어 있습니다. 메시지 입력란에 파일을 다시 첨부한 다음 다시 시도하세요.",
  "recovery.deferredSubmissionFailed":
    "이 메시지를 보내지 못했습니다. 연결 또는 채팅 설정을 확인한 다음 다시 시도하세요.",
  "recovery.credentialRejected":
    "모델 제공업체가 저장된 자격 증명을 거부했습니다. Builder.io 연결 또는 제공업체 키를 업데이트한 후 이 메시지를 다시 시도하세요.",
  "codeRequired.builderAgentNotConnected":
    "Builder Cloud Agents가 연결되지 않았습니다. 호스팅 코드 변경 작업을 실행하려면 설정에서 Builder.io를 사용하세요. 모델 제공업체 키는 채팅과 기타 AI 기능에서 계속 사용할 수 있지만 Builder Cloud Agent를 인증하지는 않습니다.",
  "recovery.diagnoseRetry": "진단 후 다시 시도",
  "recovery.forkDescription": "이 대화를 별도의 채팅 스레드로 분기합니다.",
  "recovery.forkFailed":
    "이 채팅을 분기할 수 없습니다. 새 채팅을 시작해 보세요.",
  "recovery.forking": "분기 중...",
  "recovery.newChatHint":
    "다시 시도해도 같은 오류가 발생하면 새 채팅 세션을 시작하고 이미 변경된 내용부터 계속하세요.",
  "recovery.peerEndpointBlocked": "다른 에이전트에 대한 연결이 차단됨",
  "recovery.peerEndpointBlockedHint":
    "네트워크 정책에 따라 다른 에이전트에 설정된 주소가 차단되었습니다. 워크스페이스 관리자가 연결을 검토할 수 있습니다.",
  "recovery.timeoutHistory": "시간 초과 기록",
  "recovery.backgroundTimeout":
    "이전 백그라운드 에이전트 실행이 완료 전에 시간 제한에 도달했습니다. 부분 작업은 보존되었습니다. 여기서 계속하거나 다시 시도하세요.",
  "recovery.noProgress":
    "이전 에이전트 실행이 복구 중 진행 상황을 더 이상 표시하지 않아 반복 실행을 계속하기 전에 중지되었습니다.",
  "recovery.stuckTitle": "이 채팅이 멈춘 것 같습니다.",
  "recovery.stuckNoProgress":
    "진행이 없습니다. 에이전트가 서버 시간 제한에 걸렸거나 연결이 끊겼을 수 있습니다.",
  "recovery.stuckWithDuration":
    "{{seconds}}초 동안 진행이 없습니다. 에이전트가 서버 시간 제한에 걸렸거나 연결이 끊겼을 수 있습니다.",
  "recovery.stuckRetrying": "자동으로 다시 시도하는 중입니다.",
  "recovery.statusUnreadable":
    "서버에 연결할 수 없어 이 채팅의 상태를 확인하지 못했습니다. 이미 완료되었을 수 있습니다. 계속 시도합니다.",
  "recovery.statusMismatch":
    "서버에 따르면 이 채팅은 더 이상 실행 중이 아닙니다. 새로고침하여 결과를 확인하세요.",
  "recovery.reload": "새로고침",
  "recovery.statusCheckFailed":
    "에이전트가 아직 작업 중인지 확인하기 위해 서버에 연결할 수 없습니다. 메시지를 다시 보내 재시도하세요.",
  "recovery.streamEnded":
    "이전 에이전트 스트림이 실행 복구 중 종료되었습니다. 계속하거나 다시 시도하여 실행에 다시 연결하세요.",
  "recovery.reconnectBuilder": "Builder.io 사용",
  "secrets.addCustomKeyNamed": '사용자 지정 키로 "{{name}}" 추가',
  "secrets.chooseKey": "키 선택",
  "secrets.customKey": "사용자 지정 키",
  "secrets.customKeyHint": "이름으로 아무 키나 추가",
  "secrets.emptyHint": "본인 계정을 사용하려면 키를 추가하세요.",
  "secrets.emptyMore":
    "그 외 {{count}}개는 '새로 만들기' 아래에 있거나 사용자 지정 키를 추가하세요",
  "secrets.emptyTitle": "아직 키가 없습니다.",
  "secrets.figmaTokenMustBeToken":
    "Figma 파일 URL이 아닌 Figma 액세스 토큰을 붙여넣으세요.",
  "secrets.fromEnvironment": "배포 환경에서 제공됩니다.",
  "secrets.managedInVault":
    "워크스페이스 Vault에서 관리됩니다. 이 워크스페이스의 모든 앱이 이 값을 사용합니다.",
  "secrets.openVault": "Vault 열기",
  "secrets.managedByOwner": "{{owner}}에서 관리",
  "secrets.removeCredentials": "자격 증명 제거",
  "secrets.confirmRemove": "제거",
  "secrets.sharedKeysKept":
    "일부 공유 키가 제거되지 않았습니다. 워크스페이스 관리자만 제거할 수 있습니다.",
  "secrets.newKey": "새로 만들기",
  "secrets.noKeysFound": "키를 찾을 수 없습니다.",
  "secrets.overridesVault":
    "이 개인 키는 워크스페이스 Vault 값을 재정의합니다. Vault 키를 사용하려면 제거하세요.",
  "secrets.overridesWorkspace":
    "이 개인 키는 워크스페이스 값을 재정의합니다. 공유 키를 사용하려면 제거하세요.",
  "secrets.setForWorkspace":
    "이 워크스페이스의 모든 사용자에게 설정되어 있습니다.",
  "secrets.sourceEnvironment": "환경",
  "secrets.sourceVault": "Vault",
  "secrets.sourceWorkspace": "워크스페이스",
  "secrets.statusUnavailable": "사용할 수 없음",
  "secrets.unreadable": "읽을 수 없음",
  "secrets.unreadableHelp":
    "저장되어 있지만 이 배포에서 복호화할 수 없습니다. 다시 저장하거나 삭제하세요.",
  "secrets.required": "필수",
  "secrets.searchKeys": "키 검색...",
  "secrets.usePersonalKey": "대신 개인 키 사용",
  "credentialChoice.useOrgs": "조직의 것 사용",
  "credentialChoice.useMine": "내 것 사용",
  "credentialChoice.mineInUse": "조직 키 대신 사용됩니다",
  "credentialChoice.orgsInUse": "대신 조직 키가 사용됩니다",
  "credentialChoice.orgRowInUse": "내 키 대신 사용됩니다",
  "credentialChoice.orgRowMineInUse": "대신 내 키가 사용됩니다",
  "credentialChoice.secretsOrgsInUse":
    "개인 키가 저장되어 있지만 대신 워크스페이스 값이 사용됩니다.",
  "credentialChoice.secretsMineInUse":
    "이 개인 키는 워크스페이스 값 대신 사용됩니다.",
  "credentialChoice.secretsMineInUseVault":
    "이 개인 키는 워크스페이스 Vault 값 대신 사용됩니다.",
  "credentialChoice.secretsOrgRequired":
    "개인 키가 저장되어 있지만 조직 관리자가 모두 워크스페이스 값을 사용하도록 요구합니다.",
  "credentialChoice.secretsOrgRequiredVault":
    "개인 키가 저장되어 있지만 조직 관리자가 모두 워크스페이스 Vault 값을 사용하도록 요구합니다.",
  "credentialChoice.switchFailed": "키를 전환하지 못했습니다",
  "secrets.testing": "테스트 중…",
  "secrets.cannotCheckAlone": "이 키는 단독으로 확인할 수 없습니다",
  "selection.attached": "선택한 내용의 {{formattedCount}}자가 첨부되었습니다",
  "selection.attached_other":
    "선택한 내용의 {{formattedCount}}자가 첨부되었습니다",
  "selection.clear": "선택 컨텍스트 지우기",
  "setup.addKeyInSettings": "설정에서 키 추가",
  "setup.addKeyInSettingsDescription": "개인 계정 또는 조직 계정에 추가합니다.",
  "setup.setEnvironmentVariable": "환경 변수 설정",
  "setup.setEnvironmentVariableDescription":
    "이 앱의 모든 사용자가 하나의 제공자 키를 사용합니다.",

  "setup.addOwnKeys": "직접 키 추가",
  "setup.builderCredits":
    "Builder.io는 무료 크레딧을 제공하며, 직접 API 키를 사용할 수도 있습니다.",
  "setup.builderOrOwnKeys":
    "Builder.io(무료 크레딧)를 사용하거나 직접 제공업체 키를 추가하세요.",
  "setup.reconnectBuilder": "Builder.io 다시 연결",
  "setup.connectAi": "AI 연결",
  "setup.connectBuilder": "Builder.io 사용",
  "setup.connectionsDescription":
    "설정 상태, Builder.io 액세스, 앱 시크릿, 워크스페이스 연결을 한곳에서 관리하세요.",
  "setup.connectPlaceholder": "AI를 연결하여 채팅 시작...",
  "setup.connectToChat": "AI를 연결하여 채팅",
  "setup.connectToStart": "AI를 연결하여 채팅 시작",
  "setup.modelListUnavailable": "모델을 불러오지 못했습니다.",
  "setup.providerStatusUnavailable":
    "AI를 사용할 수 있는지 확인할 수 없습니다.",
  "agentNativeClips.meetingAsk.placeholder": "무엇이든 물어보세요",
  "agentNativeClips.meetingAsk.ariaLabel": "이 회의에 대해 무엇이든 물어보세요",
  "setup.connected": "연결됨",
  "setup.connectedOrganization": "연결됨 — {{organization}}",
  "setup.connectedTo": "{{organization}}에 연결됨",
  "setup.freeCredits": "LLM, 호스팅 등을 위한 무료 크레딧 — API 키 불필요",
  "setup.keyProvider": "API 키 제공업체",
  "setup.keySaveFailed": "키를 저장할 수 없습니다.",
  "setup.storedSecurely": "이 앱에서만 사용하도록 안전하게 저장됩니다.",
  "accessGate.deniedTitle": "접근 권한이 없습니다",
  "accessGate.deniedDescription": "소유자에게 공유를 요청하세요.",
  "accessGate.missingTitle": "존재하지 않는 항목입니다",
  "accessGate.missingDescription":
    "링크가 잘못되었거나 삭제되었을 수 있습니다.",
  "accessGate.trashedTitle": "휴지통에 있는 항목입니다",
  "accessGate.trashedDescription": "복원하면 다시 열 수 있습니다.",
  "accessGate.signedOutTitle": "계속하려면 로그인하세요",
  "accessGate.signedOutDescription": "접근 권한이 있는 계정으로 로그인하세요.",
  "accessGate.signIn": "로그인",
  "accessGate.signedInAs": "로그인한 계정: {{email}}",
  "accessGate.switchAccount": "계정 전환",
  "accessGate.requestDescription":
    "접근 권한을 요청하면 소유자에게 알림이 전송됩니다.",
  "accessGate.requestSent":
    "요청을 보냈습니다. 소유자에게 알림이 전송되었습니다.",
  "accessGate.requestAccess": "접근 권한 요청",
  "accessGate.requestNoteLabel": "메모(선택 사항)",
  "accessGate.requestNotePlaceholder": "소유자에게 전달할 메모를 추가하세요",
  "accessGate.sendRequest": "요청 보내기",
  "accessGate.cancel": "취소",
  "accessGate.requestRateLimited":
    "현재 요청이 너무 많습니다. 나중에 다시 시도하세요.",
  "accessGate.requestFailed": "요청을 보내지 못했습니다. 다시 시도하세요.",
  "accessGate.signedOutRequestDescription":
    "접근 권한을 요청하려면 로그인하세요.",
  "accessRequest.title": "{{name}}님이 접근 권한을 요청했습니다",
  "accessRequest.approvedTitle": "접근이 허용되었습니다",
  "accessRequest.declinedTitle": "요청이 거부되었습니다",
  "accessRequest.allow": "허용",
  "accessRequest.decline": "거부",
  "accessRequest.unavailableTitle": "이 요청을 검토할 수 없습니다",
  "accessRequest.unavailableDescription":
    "요청이 철회되었거나 이 계정에 접근 관리 권한이 없을 수 있습니다.",
  "accessRequest.loadFailed": "이 요청을 불러올 수 없습니다.",
  "accessRequest.retry": "다시 시도",
  "accessRequest.decisionFailed":
    "결정을 저장하지 못했습니다. 다시 시도하세요.",
  "accessRequest.stale":
    "다른 사람이 이미 이 요청을 처리했거나 요청이 변경되었습니다.",
  "share.accessRequests": "접근 권한 요청",
  "share.accessRequestsLoadFailed": "접근 권한 요청을 불러올 수 없습니다.",
  "share.accessRequestsNewest": "최근 요청 {{count}}개를 표시합니다.",
  "accessRequest.emailFailed":
    "{{name}}님에게 접근 권한을 부여했지만 이메일을 보내지 못했습니다.",
  "share.allowRequestFrom": "{{name}} 허용",
  "share.declineRequestFrom": "{{name}} 거부",
  "share.add": "추가",
  "share.addPeopleEmail": "이메일로 사용자 추가",
  "share.addPeopleOrganization": "조직에서 사용자 추가",
  "share.admin": "관리자",
  "share.adminDescription": "편집 및 접근 권한 관리 가능",
  "share.commenter": "댓글 작성자",
  "share.commenterDescription": "보기 및 댓글 추가 가능",
  "share.advanced": "고급",
  "share.advancedAccess": "고급 접근 권한",
  "share.advancedDescription":
    "조직 접근 권한이 검색 결과에 표시되는 방식을 제어합니다.",
  "share.copied": "복사됨",
  "share.copy": "복사",
  "share.shareWithAgents": "에이전트와 공유",
  "share.agentContext": "에이전트 컨텍스트 링크",
  "share.agentContextDescription":
    "외부 에이전트를 위한 읽기 전용 컨텍스트입니다.",
  "share.preparingAgentLink": "에이전트 링크 준비 중...",
  "share.agentLinkUnavailable": "에이전트 링크를 만들 수 없습니다.",
  "share.retryAgentLink": "다시 시도",
  "share.editor": "편집자",
  "share.editorDescription": "편집 가능",
  "share.generalAccess": "일반 접근 권한",
  "share.hideInSearch": "검색에서 숨기기",
  "share.linkCanStillOpen": "링크가 있는 사용자는 계속 열 수 있습니다.",
  "share.loadMore": "더 불러오기",
  "share.loadFailed": "공유 설정을 불러올 수 없습니다.",
  "share.loadPeopleFailed": "사용자를 불러올 수 없습니다.",
  "share.loading": "불러오는 중...",
  "share.noAccess": "아직 접근 권한이 있는 사용자가 없습니다.",
  "share.noMatches": "일치하는 항목이 없습니다.",
  "share.noPeopleFound": "사용자를 찾을 수 없습니다.",
  "share.notifyPeople": "사용자에게 알림",
  "share.message": "메시지",
  "share.addMessage": "메시지 추가",
  "share.hideMessage": "메시지 숨기기",
  "share.messagePlaceholder": "짧은 메모 추가(선택 사항)",
  "share.organization": "조직",
  "share.organizationDescription": "조직 내 모든 사용자가 볼 수 있음",
  "share.owner": "소유자",
  "share.peopleWithAccess": "접근 권한이 있는 사용자",
  "share.canView": "보기 가능",
  "share.canComment": "댓글 가능",
  "share.canEdit": "편집 가능",
  "share.canManageAccess": "액세스 관리 가능",
  "share.onlyPeopleInvited": "초대된 사용자만",
  "share.anyoneInOrganization": "조직의 모든 사용자",
  "share.anyoneAtOrganization": "{{organization}}의 모든 사용자",
  "share.anyoneWithLink": "링크가 있는 모든 사용자",
  "share.invite": "초대",
  "share.addPeopleOrAgents": "사용자 또는 에이전트 추가",
  "share.you": "나",
  "share.agentBadge": "에이전트",
  "share.removeAccess": "액세스 삭제",
  "share.loadAgentsFailed": "에이전트를 불러올 수 없습니다.",
  "share.namesUnavailable": "이름을 불러올 수 없어 이메일을 표시합니다.",
  "share.copyLink": "링크 복사",
  "share.copyLinkFailed": "링크를 복사할 수 없습니다.",
  "share.sendTo": "보내기",
  "share.openInClaude": "Claude에서 열기",
  "share.openInClaudeCode": "Claude Code에서 열기",
  "share.openInCodex": "Codex에서 열기",
  "share.copyAgentPrompt": "에이전트 프롬프트 복사",
  "share.copyAgentLink": "에이전트 링크 복사",
  "share.copyAgentLinkFailed": "에이전트 링크를 복사할 수 없습니다.",
  "share.copiedAgentLink": "에이전트 링크를 복사했습니다",
  "share.retryAgentLinkItem": "에이전트 링크 다시 시도",
  "share.mcpServerSettings": "MCP 서버 설정",
  "share.copiedAgentPrompt": "에이전트 프롬프트를 복사했습니다",
  "share.copyAgentPromptFailed": "에이전트 프롬프트를 복사할 수 없습니다.",
  "share.agentReadPrompt":
    '이 항목({{label}})을 읽어 주세요: {{url}}\n\n{{mcpUrl}}에 사용 가능한 MCP 연결을 사용해 {{idParam}} "{{id}}"(으)로 {{actions}}을(를) 호출하세요. 내 계정의 기존 권한을 사용하세요.\n\n연결이 없거나 로그아웃되어 있으면 연결하고 로그인하도록 요청하세요: {{connectUrl}}. 내가 확인하면 다시 읽어 주세요. 읽기가 거부되면 알려 주세요.',
  "share.private": "비공개",
  "share.privateDescription": "접근 권한이 있는 사용자만 볼 수 있음",
  "share.public": "공개",
  "share.publicDescription": "링크가 있는 모든 사용자가 볼 수 있음",
  "share.remove": "제거",
  "share.removeInvitee": "{{email}} 제거",
  "share.role": "역할",
  "share.searching": "검색 중...",
  "share.share": "공유",
  "share.shareLink": "공유 링크",
  "share.shareOptions": "공유 옵션",
  "share.titleWithResource": '"{{title}}" 공유',
  "share.titleWithType": "{{type}} 공유",
  "share.triggerWithVisibility": "공유({{visibility}})",
  "share.unknownPerson": "알 수 없는 사용자",
  "share.viewer": "뷰어",
  "share.viewerDescription": "보기 가능",
  "share.userGroup": "사용자 그룹",
  "share.ownedByAnyone": "소유자 전체",
  "share.ownedByMe": "내가 소유",
  "share.sharedWithMe": "나와 공유됨",
  "share.confirmOrganizationTitle": "조직과 공유할까요?",
  "share.confirmOrganizationTitleNamed": "{{organization}}와(과) 공유할까요?",
  "share.confirmOrganizationDescription":
    "새 구성원을 포함한 조직의 모든 사용자가 이 항목을 열고 메시지, 파일 등 모든 내용을 볼 수 있게 됩니다. 나중에 변경할 수 있습니다.",
  "share.confirmOrganizationDescriptionNamed":
    "새 구성원을 포함한 {{organization}}의 모든 사용자가 이 항목을 열고 메시지, 파일 등 모든 내용을 볼 수 있게 됩니다. 나중에 변경할 수 있습니다.",
  "share.confirmOrganizationAction": "조직과 공유",
  "share.confirmOrganizationSharing": "공유하는 중...",
  "share.confirmPublicTitle": "링크가 있는 모든 사용자와 공유할까요?",
  "share.confirmPublicDescription":
    "조직 외부 사용자를 포함해 링크가 있는 모든 사용자가 이 항목을 열고 모든 내용을 볼 수 있습니다. 나중에 변경할 수 있습니다.",
  "share.confirmPublicAction": "공개로 공유",
  "status.resuming": "재개 중",
  "status.stillWorking": "계속 작업 중",
  "status.thinking": "생각 중",
  "status.working": "작업 중",
  "status.workingFor": "{{duration}} 동안 작업 중",
  "shell.chat": "채팅",
  "shell.loadingTerminal": "터미널 불러오는 중...",
  "shell.toggleAgent": "에이전트 표시 전환",
  "status.contactingModel": "모델에 연결 중",
  "status.starting": "{{activity}} 시작 중...",
  "status.preparing": "{{activity}} 준비 중...",
  "status.writing": "{{activity}} 작성 중...",
  "status.stillGenerating": "{{activity}} 계속 생성 중",
  "status.runningTool": "{{activity}} 실행 중",
  "tabs.allChats": "모든 채팅",
  "tabs.closeTab": "탭 닫기",
  "tabs.main": "메인",
  "tabs.newChat": "새 채팅",
  "tabs.subAgent": "하위 에이전트...",
  "tool.askedAgent": "{{agent}}에게 요청함",
  "tool.askingAgent": "{{agent}}에게 요청 중...",
  "tool.elapsed": "{{duration}} 경과",
  "tool.askingAgentFailed": "{{agent}}에게 요청하는 중 오류 발생",
  "tool.agentApprovalTitle": "{{agent}}에서 승인이 필요합니다",
  "tool.agentApprovalReview": "{{agent}}에서 검토",
  "tool.agentApprovalReturn": "{{agent}}에서 승인한 후 여기에서 계속하세요.",
  "tool.agentApprovalContinueMessage":
    "{{agent}}에서 승인했습니다. 계속해 주세요.",
  "tool.failedWithoutDetails": "오류 세부 정보가 없습니다.",
  "tool.input": "입력",
  "tool.inputWithLabel": "입력 - {{label}}",
  "tool.identifierHidden": "[식별자 숨김]",
  "tool.contentOmitted": "[내용 생략]",
  "tool.circularReference": "[순환 참조]",
  "tool.interrupted":
    "완료 보고 전에 중단되었습니다. 작업이 완료되었을 수도 있고 아닐 수도 있습니다. 다시 시도하기 전에 확인하세요.",
  "tool.longRunning":
    "계속 작업 중입니다. 대규모 업데이트에는 1~2분이 걸릴 수 있습니다.",
  "tool.ranTools": "도구 {{count}}개 실행",
  "tool.ranTools_other": "도구 {{count}}개 실행",
  "tool.rawOutput": "{{tool}} 도구 호출 원본 출력",
  "credentials.ranWith": "사용한 자격 증명: {{sources}}",
  "credentials.ownedByUser": "내 {{credential}}",
  "credentials.ownedByOrg": "조직의 {{credential}}",
  "credentials.providerMethod": "{{provider}} {{method}}",
  "credentials.method.oauth": "OAuth",
  "credentials.method.apiKey": "API 키",
  "credentials.method.pat": "개인 액세스 토큰",
  "credentials.method.botToken": "봇 토큰",
  "credentials.method.basic": "사용자 이름 및 비밀번호",
  "credentials.method.serviceAccount": "서비스 계정",
  "credentials.method.clientCredentials": "클라이언트 자격 증명",
  "credentials.method.oauthClient": "OAuth 앱",
  "credentials.method.none": "자격 증명 없음",
  "credentials.scopeUser": "내 것",
  "credentials.scopeOrg": "조직",
  "tool.repeated": "{{count}}회 반복",
  "tool.result": "결과",
  "tool.subAgentTask": "하위 에이전트 작업",
  "thinking.collapsed": "접음",
  "thinking.display": "생각 표시",
  "thinking.expanded": "펼침",
  "thinking.hidden": "숨김",
  "tool.thought": "생각",
  "tool.thoughtFor": "{{duration}} 동안 생각함",
  "tool.viewOutput": "{{tool}} 출력 보기",
  "tool.worked": "작업함",
  "tool.workedFor": "{{duration}} 동안 작업함",
  "widget.chart": "차트",
  "widget.chartActions": "차트 작업",
  "widget.chartRowsOmitted": "이 차트에는 사용 가능한 행 중 일부만 표시됩니다.",
  "widget.dataSources": "데이터 소스",
  "widget.tableActions": "표 작업",
  "widget.dataChart": "데이터 차트",
  "widget.dataInsights": "데이터 인사이트",
  "widget.dataTable": "데이터 테이블",
  "widget.downloadCsv": "CSV 다운로드",
  "widget.connectProvider": "{{provider}} 연결",
  "widget.loadingToolResult": "도구 결과를 불러오는 중",
  "widget.actionOpen": "열기",
  "widget.actionBestSharedTime": "가장 적합한 공통 시간",
  "widget.actionUseThisTime": "이 시간 사용",
  "widget.actionReview": "검토 / 수정",
  "widget.actionDraftSaved": "임시보관함에 저장됨",
  "widget.actionScheduledEmail": "예약된 이메일",
  "widget.actionBookingLink": "예약 링크",
  "widget.actionDurationMinutes": "{{count}}분",
  "widget.actionDraftSavedDetail": "임시보관함에 저장됨 · {{recipient}}",
  "widget.actionUndo": "실행 취소",
  "widget.actionUndoing": "실행 취소 중…",
  "widget.actionUndoFailed": "실행 취소 실패",
  "widget.actionUndoUnknown": "실행 취소 상태를 확인할 수 없음",
  "widget.actionChanges": "{{count}}개 변경사항",
  "widget.actionChanges_one": "{{count}}개 변경사항",
  "widget.actionChanges_other": "{{count}}개 변경사항",
  "widget.actionStatus.suggested": "추천됨",
  "widget.actionStatus.created": "생성됨",
  "widget.actionStatus.draft": "초안",
  "widget.actionStatus.draftReview": "검토 대기 중",
  "widget.actionStatus.updated": "업데이트됨",
  "widget.actionStatus.deleted": "삭제됨",
  "widget.actionStatus.sent": "전송됨",
  "widget.actionStatus.scheduled": "예약됨",
  "widget.actionStatus.enabled": "사용 설정됨",
  "widget.actionStatus.disabled": "사용 중지됨",
  "widget.actionStatus.undone": "실행 취소됨",
  "widget.preferenceAutomatic": "자동",
  "widget.appearancePreset.default": "기본",
  "widget.appearancePreset.warm": "웜",
  "widget.appearancePreset.ocean": "오션",
  "widget.appearancePreset.forest": "포레스트",
  "widget.appearancePreset.rose": "로즈",
  "widget.appearancePreset.slate": "슬레이트",
  "widget.noRows": "행 없음",
  "widget.points": "포인트 {{formattedCount}}개",
  "widget.points_other": "포인트 {{formattedCount}}개",
  "widget.rows": "{{formattedCount}}개 행",
  "widget.rows_other": "{{formattedCount}}개 행",
  "widget.sampled": "샘플링됨",
  "settings.emailTitle": "이메일",
  "settings.emailChange": "이메일 변경",
  "settings.emailChanging": "보내는 중...",
  "settings.emailChangeSent":
    "이 변경을 확인하는 방법을 이메일에서 확인하세요.",
  "settings.emailChangeError": "확인 메일을 보내지 못했습니다.",
  "settings.emailNewLabel": "새 이메일",
  "settings.emailNewPlaceholder": "새 이메일 입력",
  "usage.builderCredits": "Builder 크레딧",
  "featureFlags.builderCreditReferrals.name": "Builder 크레딧 추천",
  "featureFlags.builderCreditReferrals.description":
    "사용량에 연결된 Builder 워크스페이스의 추천 세부정보를 표시합니다.",
  "featureFlags.scope.appliesTo": "적용 대상",
  "featureFlags.scope.org": "이 조직",
  "featureFlags.scope.global": "모든 조직",
  "featureFlags.scope.setForOrg": "이 조직에 설정됨",
  "featureFlags.scope.setForGlobal": "모든 조직에 설정됨",
  "featureFlags.scope.overridesGlobal": "모든 조직 규칙을 재정의함",
  "featureFlags.scope.overridesGlobalTooltip":
    "이 조직의 자체 규칙이 모든 조직 규칙을 대신합니다. 모든 조직 규칙: {{audience}}.",
  "featureFlags.scope.unreadable": "읽을 수 없음",
  "featureFlags.scope.enableForMeOrg": "이 조직의 규칙에 나를 추가합니다",
  "featureFlags.scope.enableForMeGlobal": "모든 조직 규칙에 나를 추가합니다",
  "featureFlags.scope.turnOffOrg": "이 조직에서 끄기",
  "featureFlags.scope.turnOffGlobal": "모든 조직에서 끄기",
  "featureFlags.scope.turnOffOrgTitle": "이 조직에서 {{name}}을(를) 끌까요?",
  "featureFlags.scope.turnOffGlobalTitle":
    "모든 조직에서 {{name}}을(를) 끌까요?",
  "featureFlags.scope.turnOffOrgDescription":
    "이 조직의 모든 사용자 액세스가 즉시 제거됩니다. 나중에 새 롤아웃을 구성할 수 있습니다.",
  "featureFlags.scope.turnOffGlobalDescription":
    "자체 규칙이 없는 모든 조직에서 액세스가 즉시 제거됩니다. 나중에 새 롤아웃을 구성할 수 있습니다.",
  "featureFlags.scope.summaryOrg": "이 조직: {{audience}}.",
  "featureFlags.scope.summaryGlobal": "모든 조직: {{audience}}.",
  "featureFlags.scope.orgKeepsOwnRule": "이 조직은 자체 규칙을 유지합니다.",
  "usage.inviteFriends": "친구 초대",
  "usage.inviteCredits":
    "친구가 구독하면 Builder 크레딧 {{amount}}개를 받을 수 있습니다.",
  "usage.copyInviteLink": "초대 링크 복사",
  "usage.inviteLinkCopied": "초대 링크를 복사했습니다",
  "usage.creditBalance": "워크스페이스 잔액",
  "usage.monthlyLimit": "월간 한도",
  "usage.dailyDefaultLimit": "기본 일일 한도",
  "usage.creditUsedOfLimit": "{{limit}} 중 {{used}} 사용",
  "usage.creditRemaining": "{{amount}} 남음",
  "usage.creditUsageUnavailable":
    "Builder 크레딧 사용량을 불러오지 못했습니다.",
  "usage.estimatedBuilderCredits": "~{{amount}} 예상 크레딧",
  "usage.otherUsdSpend": "{{amount}} 기타 USD",
  "usage.noBuilderCredits": "Builder 크레딧 0",
  "usage.otherUnclassifiedSpend": "기타 또는 분류되지 않은 USD 사용액",
  "usage.providerSpendDetail": "Builder 청구 외 제공업체 사용 또는 이전 호출",
  "usage.providerSpendToday": "오늘 기타 또는 분류되지 않은 사용량: {{amount}}",
  "usage.driverCreditsAndUsd": "Builder 크레딧 / USD",
  "observability.insights.verdictSmooth": "문제없이 작동 중",
  "observability.insights.verdictLook_other": "확인해볼 점 {{count}}개",
  "observability.insights.verdictProblems_other": "문제 {{count}}개",
  "observability.insights.spentSummary_other":
    "지난 {{days}}일 동안 프롬프트 {{count}}개에 {{amount}}를 사용했습니다.",
  "observability.insights.handledLabel": "Agent-Native가 처리:",
  "observability.insights.handledHeading": "Agent-Native가 처리",
  "observability.insights.handledParallel":
    "도구 호출 {{count}}개를 동시에 실행해 하나씩 실행할 때보다 약 {{duration}} 더 빨랐습니다.",
  "observability.insights.handledRecovered_other":
    "도구 오류 {{count}}건에서 멈추지 않고 복구했습니다.",
  "observability.insights.avgPerPrompt": "프롬프트당 평균",
  "observability.insights.completed": "완료",
  "observability.insights.completedDetail": "최근 {{total}}개 중 {{done}}개",
  "observability.insights.completedRecovered_other":
    "최근 {{total}}개 중 {{done}}개(도구 오류 {{count}}건 복구 후)",
  "observability.insights.typicalTime": "일반적인 소요 시간",
  "observability.insights.median": "중앙값",
  "observability.insights.sampleNote":
    "완료율, 일반 소요 시간, Agent-Native가 처리한 내용, 발견 사항은 전체 {{total}}개 중 최근 {{shown}}개 프롬프트 기준입니다.",
  "observability.insights.changeSame": "이전 기간과 동일",
  "observability.insights.changeUp": "↑ {{percent}}%(이전 기간 대비)",
  "observability.insights.changeDown": "↓ {{percent}}%(이전 기간 대비)",
  "observability.insights.kindProblem": "문제",
  "observability.insights.kindSaving": "절약",
  "observability.insights.kindInfo": "참고",
  "observability.insights.fixLabel": "해결 방법:",
  "observability.insights.openPrompt": "프롬프트 열기",
  "observability.insights.seePrompts_other": "프롬프트 {{count}}개 보기",
  "observability.insights.erroredTitle_other":
    "프롬프트 {{count}}개가 오류로 종료됨",
  "observability.insights.erroredBody": "에이전트가 완료되기 전에 멈췄습니다.",
  "observability.insights.erroredFix":
    "프롬프트를 열면 멈추기 전 마지막으로 수행한 작업을 확인할 수 있습니다.",
  "observability.insights.toolFailedTitle_other":
    "{{tool}} 도구가 프롬프트 {{count}}개에서 실패했습니다",
  "observability.insights.toolFailedSaid": '표시된 오류: "{{error}}"',
  "observability.insights.toolFailedGeneric": "도구에서 오류가 발생했습니다.",
  "observability.insights.toolRecoveredAll":
    "에이전트가 매번 복구하고 작업을 완료했습니다.",
  "observability.insights.toolRecoveredSome":
    "에이전트가 그중 {{count}}건에서 복구하고 완료했습니다.",
  "observability.insights.restartTitle":
    "다시 시작하는 데 약 {{amount}}가 들었습니다(지출의 {{percent}}%)",
  "observability.insights.restartBody":
    "최근 프롬프트 {{total}}개 중 {{count}}개에서 {{reason}} 이후 이미 보낸 내용을 재사용하지 않고 전체 대화를 다시 보냈습니다.",
  "observability.insights.reasonToolLookup": "새 도구를 가져온",
  "observability.insights.reasonPrefixChanged": "지침 앞부분이 바뀐",
  "observability.insights.fixToolLookup":
    "initialToolNames로 이 앱이 사용하는 도구를 미리 로드하면 프롬프트 전체에서 도구 목록이 바뀌지 않습니다.",
  "observability.insights.fixPrefixChanged":
    "타임스탬프나 단계별 상태처럼 계속 바뀌는 내용은 시스템 프롬프트에 넣지 마세요.",
  "observability.insights.priciestTitle":
    "프롬프트 1개가 최근 지출의 {{percent}}%를 차지했습니다",
  "observability.insights.priciestBody_other":
    '"{{prompt}}"는 {{count}}단계에 걸쳐 {{amount}}가 들었습니다.',
  "observability.insights.untitledPrompt": "제목 없는 프롬프트",
  "observability.insights.promptsHeading": "프롬프트",
  "observability.insights.showing": "{{count}}개 표시 중",
  "observability.insights.sortNewest": "최신순",
  "observability.insights.sortCost": "비용 높은순",
  "observability.insights.emptyPrompts":
    "이 기간에는 아직 프롬프트가 없습니다. 완료되면 몇 초 후 여기에 표시됩니다.",
  "observability.insights.promptNotSaved":
    "프롬프트 텍스트가 저장되지 않았습니다",
  "observability.insights.ratedHelpful": "도움됨으로 평가",
  "observability.insights.ratedUnhelpful": "도움 안 됨으로 평가",
  "observability.insights.notRated": "평가 없음",
  "observability.insights.stoppedWithError": "오류로 중단됨",
  "observability.insights.detailsUnavailable":
    "단계별 세부 정보는 더 이상 확인할 수 없습니다",
  "observability.insights.answered": "답변 완료",
  "observability.insights.finished": "종료",
  "observability.insights.startedOverShort": "{{count}}× 다시 시작",
  "observability.insights.recoveredShort_other":
    "도구 오류 {{count}}건에서 복구",
  "observability.insights.toolsFailedShort_other": "도구 {{count}}개 실패",
  "observability.insights.headerDuration": "{{duration}} 만에",
  "observability.insights.stepsCount_other": "{{count}}단계",
  "observability.insights.whatItDid": "수행한 작업:",
  "observability.insights.replyNotSaved":
    "이 프롬프트의 답변 텍스트는 저장되지 않았습니다.",
  "observability.insights.showAll": "전체 보기",
  "observability.insights.showLess": "간략히 보기",
  "observability.insights.moreTools": "+{{count}}개 더",
  "observability.insights.failedSuffix": "실패",
  "observability.insights.timesCount": "{{label}} ×{{count}}",
  "observability.insights.startedOverNote_other":
    "{{reason}} 이후 {{count}}번 다시 시작했습니다. 이로 인해 {{total}} 중 약 {{amount}}가 들었습니다.",
  "observability.insights.toolFailedNote_other":
    "{{tool}} 도구가 {{count}}번 실패했습니다.",
  "observability.insights.toolFailedRecoveredNote_other":
    "{{tool}} 도구가 {{count}}번 실패했지만 에이전트가 계속 진행해 완료했습니다.",
  "observability.insights.showSteps_other": "{{count}}단계 보기",
  "observability.insights.hideSteps": "단계 숨기기",
  "observability.insights.costDetails": "비용 세부 정보 및 점검",
  "observability.insights.turnReply": "답변 작성",
  "observability.insights.turnThought": "충분히 검토",
  "observability.insights.startedOverTag": "다시 시작",
  "observability.insights.toolFailedTag": "도구 실패",
  "observability.insights.turnContext":
    "컨텍스트로 {{tokens}} 토큰을 보냈고, 그중 {{percent}}%는 이전 내용을 재사용했습니다.",
  "observability.insights.turnExpired":
    "일시 중지 후 저장된 컨텍스트가 만료되었습니다. 이는 정상적인 동작입니다.",
  "observability.insights.turnOutput": "{{tokens}} 토큰을 출력했습니다.",
  "observability.insights.turnRestart":
    "{{reason}} 이후 다시 시작해 재사용할 때보다 약 {{amount}} 더 들었습니다.",
  "observability.insights.noCacheCompare":
    "정가 기준으로, 이전 컨텍스트를 재사용해 이 프롬프트의 비용이 {{noCache}}에서 {{estimated}}로 줄었습니다.",
  "observability.insights.partReused": "재사용한 컨텍스트",
  "observability.insights.partSaved": "캐시에 저장",
  "observability.insights.partNew": "새 컨텍스트",
  "observability.insights.partOutput": "모델이 생성한 출력",
  "observability.insights.checksHeading": "자동 점검",
  "observability.insights.checksNone": "기록된 항목이 없습니다.",
  "observability.insights.checksGraded": "(모델이 채점함)",
  "observability.insights.checksNote":
    "프레임워크 점검은 결과가 좋았는지가 아니라 실행 과정(오류, 단계, 속도)을 확인합니다.",
  "observability.insights.lookedForTools": "도구 추가 조회",
  "observability.insights.prevPrompt": "이전 프롬프트 (K)",
  "observability.insights.nextPrompt": "다음 프롬프트 (J)",
  "observability.insights.toolVerb.add": "{{object}} 추가",
  "observability.insights.toolVerb.analyze": "{{object}} 분석",
  "observability.insights.toolVerb.apply": "{{object}} 적용",
  "observability.insights.toolVerb.capture": "{{object}} 캡처",
  "observability.insights.toolVerb.check": "{{object}} 확인",
  "observability.insights.toolVerb.connect": "{{object}} 연결",
  "observability.insights.toolVerb.create": "{{object}} 만들기",
  "observability.insights.toolVerb.delete": "{{object}} 삭제",
  "observability.insights.toolVerb.duplicate": "{{object}} 복제",
  "observability.insights.toolVerb.edit": "{{object}} 편집",
  "observability.insights.toolVerb.export": "{{object}} 내보내기",
  "observability.insights.toolVerb.fetch": "{{object}} 가져오기",
  "observability.insights.toolVerb.find": "{{object}} 찾기",
  "observability.insights.toolVerb.generate": "{{object}} 생성",
  "observability.insights.toolVerb.index": "{{object}} 색인화",
  "observability.insights.toolVerb.insert": "{{object}} 삽입",
  "observability.insights.toolVerb.list": "{{object}} 목록 조회",
  "observability.insights.toolVerb.move": "{{object}} 이동",
  "observability.insights.toolVerb.navigate": "{{object}} 이동",
  "observability.insights.toolVerb.open": "{{object}} 열기",
  "observability.insights.toolVerb.present": "{{object}} 제시",
  "observability.insights.toolVerb.propose": "{{object}} 제안",
  "observability.insights.toolVerb.query": "{{object}} 조회",
  "observability.insights.toolVerb.read": "{{object}} 읽기",
  "observability.insights.toolVerb.remove": "{{object}} 제거",
  "observability.insights.toolVerb.rename": "{{object}} 이름 변경",
  "observability.insights.toolVerb.reply": "{{object}} 답장",
  "observability.insights.toolVerb.resolve": "{{object}} 해결",
  "observability.insights.toolVerb.run": "{{object}} 실행",
  "observability.insights.toolVerb.save": "{{object}} 저장",
  "observability.insights.toolVerb.search": "{{object}} 검색",
  "observability.insights.toolVerb.send": "{{object}} 전송",
  "observability.insights.toolVerb.set": "{{object}} 설정",
  "observability.insights.toolVerb.take": "{{object}} 가져오기",
  "observability.insights.toolVerb.update": "{{object}} 업데이트",
  "observability.insights.toolVerb.upload": "{{object}} 업로드",
  "observability.insights.toolVerb.view": "{{object}} 보기",
  "observability.insights.toolVerb.write": "{{object}} 작성",
  "billing.builderCreditLimitTitle": "Builder 크레딧을 모두 사용했습니다",
  "billing.builderCreditLimitEmailBody":
    "연결된 Builder 계정의 크레딧이 소진되어 AI 요청이 중단되었습니다. Builder 플랜을 업그레이드하면 계속 이용할 수 있습니다.",
  "billing.builderCreditUpgrade": "플랜 업그레이드",
  "settings.usage.tabsLabel": "사용량 보기",
  "settings.usage.tabOverview": "개요",
  "settings.usage.tabActivity": "활동",
  "settings.usage.rangeLabel": "기간",
  "settings.usage.range7": "최근 7일",
  "settings.usage.range30": "최근 30일",
  "settings.usage.range90": "최근 90일",
  "settings.usage.appFilterLabel": "앱",
  "settings.usage.allApps": "모든 앱",
  "settings.usage.unattributedApp": "미지정",
  "settings.usage.unclassifiedUsage": "분류되지 않은 사용량",
  "settings.usage.peopleFilterLabel": "사용자",
  "settings.usage.everyone": "모든 사람",
  "settings.usage.justYou": "나만",
  "settings.usage.estimatedSpend": "예상 비용",
  "settings.usage.creditSpend": "Builder.io 크레딧 사용량",
  "settings.usage.yourEstimatedSpend": "내 예상 비용",
  "settings.usage.yourCreditSpend": "내 Builder.io 크레딧 사용량",
  "settings.usage.calls": "호출",
  "settings.usage.chatgptPlanUsage": "ChatGPT 요금제 사용량",
  "settings.usage.tokens": "토큰",
  "settings.usage.activePeople": "활성 사용자",
  "settings.usage.history": "사용 기록",
  "settings.usage.historyDimensionLabel": "사용 기록 그룹화",
  "settings.usage.byFeature": "기능별",
  "settings.usage.byApp": "앱별",
  "settings.usage.byModel": "모델별",
  "settings.usage.bySurface": "사용 위치별",
  "settings.usage.historyChartLabel": "일별 사용량",
  "settings.usage.noUsage": "이 기간에 사용량이 없습니다.",
  "settings.usage.total": "합계",
  "settings.usage.featureChat": "채팅",
  "settings.usage.featureSubAgents": "하위 에이전트",
  "settings.usage.featureAutomations": "자동화",
  "settings.usage.other": "기타",
  "settings.usage.unknownModel": "알 수 없는 모델",
  "settings.usage.surfaceApp": "앱 내",
  "settings.usage.topChats": "상위 채팅",
  "settings.usage.untitledChat": "제목 없는 채팅",
  "settings.usage.titleUnavailable": "제목을 불러올 수 없습니다",
  "settings.usage.showAll": "모두 보기",
  "settings.usage.showLess": "간단히 보기",
  "settings.usage.topPeople": "상위 사용자",
  "settings.usage.you": "나",
  "settings.usage.toolCalls": "도구 호출",
  "settings.usage.toolCallsChartLabel": "일별 도구 호출",
  "settings.usage.noToolCalls": "이 기간에 도구 호출이 없습니다.",
  "settings.usage.toolCallsUnavailable": "도구 호출을 불러올 수 없습니다.",
  "settings.usage.modelCalls": "모델 호출",
  "settings.usage.modelCallsDimensionLabel": "모델 호출 그룹화",
  "settings.usage.modelCallsChartLabel": "일별 모델 호출",
  "settings.usage.noModelCalls": "이 기간에 모델 호출이 없습니다.",
  "settings.usage.recentPrompts": "최근 프롬프트",
  "settings.usage.promptNotCaptured": "기록되지 않은 프롬프트",
  "settings.usage.promptUnavailable": "프롬프트를 불러올 수 없습니다",
  "settings.usage.loadError": "사용량을 불러올 수 없습니다.",
  "settings.usage.yourAlerts": "내 알림",
  "settings.usage.alertsLoadError": "알림을 불러올 수 없습니다.",
  "settings.usage.alertDailySpend": "일일 비용",
  "settings.usage.alertMonthlySpend": "월간 비용",
  "settings.usage.alertDailyTokens": "일일 토큰",
  "settings.usage.alertMonthlyTokens": "월간 토큰",
  "settings.usage.alertOnTrack": "한도 내",
  "settings.usage.alertOverLimit": "한도 초과",
  "settings.usage.alertDismissed": "닫음",
  "settings.usage.alertOff": "꺼짐",
  "settings.usage.alertProgressDay": "오늘 {{limit}} 중 {{current}}",
  "settings.usage.alertProgressMonth": "이번 달 {{limit}} 중 {{current}}",
  "settings.usage.alertChannelsBoth": "앱 내 및 이메일",
  "settings.usage.alertChannelInApp": "앱 내",
  "settings.usage.alertChannelEmail": "이메일",
  "settings.usage.alertDefault": "기본값",
  "settings.usage.alertEdit": "편집",
  "settings.usage.alertDialogTitle": "{{name}} 알림",
  "settings.usage.alertThreshold": "알림 기준",
  "settings.usage.alertHintDayAll": "하루 기준, 모든 앱.",
  "settings.usage.alertHintMonthAll": "한 달 기준, 모든 앱.",
  "settings.usage.alertHintDayApp": "하루 기준, {{app}}.",
  "settings.usage.alertHintMonthApp": "한 달 기준, {{app}}.",
  "settings.usage.alertNotify": "알림 방법",
  "settings.usage.alertEnabled": "알림 켜기",
  "settings.usage.alertReset": "기본값으로 재설정",
  "settings.usage.alertInvalidLimit": "0보다 큰 금액을 입력하세요.",
  "settings.usage.alertNoChannel": "알림 방법을 하나 이상 선택하세요.",
  "settings.usage.alertSaveError": "알림을 저장할 수 없습니다.",
  "settings.usage.unitUsd": "USD",
  "settings.usage.unitCredits": "크레딧",
  "settings.usage.unitTokens": "토큰",
  "settings.usage.creditAmount_other": "{{amount}} 크레딧",
  "settings.usage.tokenAmount_other": "{{amount}} 토큰",
  "settings.storage.provider": "제공업체",
  "settings.storage.providerOther": "기타 S3 호환 서비스",
  "settings.storage.endpoint": "엔드포인트 URL",
  "settings.storage.bucket": "버킷",
  "settings.storage.accessKeyId": "액세스 키 ID",
  "settings.storage.secretAccessKey": "비밀 액세스 키",
  "settings.storage.region": "리전",
  "settings.storage.publicUrl": "공개 URL",
  "settings.storage.optional": "선택 사항",
  "settings.storage.saved": "저장됨",
  "settings.storage.hintAws": "버킷 리전의 엔드포인트를 사용하세요.",
  "settings.storage.hintR2": "R2 버킷 설정에서 확인할 수 있습니다.",
  "settings.storage.hintSupabase":
    "프로젝트의 Storage 설정에서 확인할 수 있습니다.",
  "settings.storage.hintOther":
    "MinIO, Backblaze B2, Wasabi, DigitalOcean Spaces도 사용할 수 있습니다.",
  "settings.storage.save": "저장",
  "settings.storage.saving": "저장 중…",
  "settings.storage.cancel": "취소",
  "settings.storage.clear": "자격 증명 지우기",
  "settings.storage.clearing": "지우는 중…",
  "settings.storage.clearTitle": "스토리지 자격 증명을 지울까요?",
  "settings.storage.clearBuilder":
    "새 업로드는 Builder.io 스토리지에 저장됩니다.",
  "settings.storage.clearNoFallback":
    "스토리지를 다시 설정할 때까지 업로드가 실패합니다.",
  "settings.storage.clearExisting": "기존 파일은 {{bucket}}에 남아 있습니다.",
  "settings.storage.clearExistingGeneric": "기존 파일은 버킷에 남아 있습니다.",
  "settings.storage.invalidUrl":
    "https:// 또는 http://로 시작하는 URL을 사용하세요.",
  "settings.storage.invalidBucket":
    "버킷 이름에는 문자, 숫자, 점, 하이픈, 밑줄만 사용할 수 있습니다.",
  "settings.storage.savedNotice":
    "파일 스토리지를 저장했습니다. 새 업로드는 {{bucket}}에 저장됩니다.",
  "settings.storage.cleared": "스토리지 자격 증명을 지웠습니다.",
  "settings.storage.clearedBuilder":
    "스토리지 자격 증명을 지웠습니다. 새 업로드는 Builder.io에 저장됩니다.",
  "settings.storage.saveFailed": "파일 스토리지를 저장할 수 없습니다.",
  "settings.storage.clearFailed": "스토리지 자격 증명을 지울 수 없습니다.",
  "settings.timezoneLoadFailed": "시간대를 불러올 수 없습니다.",
  "settings.storage.loadFailed": "파일 스토리지 설정을 불러올 수 없습니다.",
  "settings.storage.retry": "다시 시도",
  "settings.storage.unreadable":
    "저장된 스토리지 설정 일부를 확인할 수 없습니다. 다시 시도하거나 저장하기 전에 읽을 수 없는 필수 값을 교체하세요.",
  "settings.storage.unreadableField":
    "저장된 값을 읽을 수 없습니다. 다시 입력하세요.",
  "settings.storage.clearUnreadableField": "읽을 수 없는 {{field}} 지우기",
  "settings.storage.unreadableFieldCleared":
    "저장하면 이 저장된 값이 삭제됩니다.",
  "settings.storage.adminOnly":
    "조직 소유자와 관리자만 파일 스토리지를 변경할 수 있습니다.",
  "settings.audit.action": "작업",
  "settings.audit.agentVia": "{{protocol}}를 통한 에이전트",
  "settings.audit.allApps": "모든 앱",
  "settings.audit.app": "앱",
  "settings.audit.approval": "승인",
  "settings.audit.approvalAgentChat": "에이전트 채팅에서 승인됨",
  "settings.audit.approvalA2AReview": "에이전트 작업 검토 페이지에서 승인됨",
  "settings.audit.approvalMcpClient": "MCP 클라이언트가 수락함(확인되지 않음)",
  "settings.audit.approvalMcpReview": "MCP 작업 검토 페이지에서 승인함",
  "settings.audit.approvalCliPrompt":
    "CLI 확인 프롬프트에서 승인함(확인되지 않음)",
  "settings.audit.approvalCliFlag": "--approved로 다시 실행함(확인되지 않음)",
  "settings.audit.changedBy": "변경한 사람",
  "settings.audit.close": "닫기",
  "settings.audit.empty": "이 기간에는 변경 사항이 없습니다.",
  "settings.audit.emptyDescription":
    "사용자와 에이전트가 변경한 내용이 여기에 표시됩니다.",
  "settings.audit.failed": "실패",
  "settings.audit.input": "입력",
  "settings.audit.inputLoadFailed": "입력을 불러올 수 없습니다.",
  "settings.audit.last30Days": "지난 30일",
  "settings.audit.last7Days": "지난 7일",
  "settings.audit.last90Days": "지난 90일",
  "settings.audit.loadFailed": "감사 로그를 불러올 수 없습니다.",
  "settings.audit.loading": "감사 로그 불러오는 중",
  "settings.audit.oauthClient": "OAuth 클라이언트",
  "settings.audit.onBehalfOf": "요청한 사람",
  "settings.audit.range": "기간",
  "settings.audit.refused": "거부됨",
  "settings.audit.reportedClient": "자체 보고된 클라이언트",
  "settings.audit.result": "결과",
  "settings.audit.showMore": "{{count}}개 더 보기",
  "settings.audit.succeeded": "성공",
  "settings.audit.system": "시스템",
  "settings.audit.target": "대상",
  "settings.audit.when": "시간",
  "accountMenu.label": "계정",
  "accountMenu.loading": "계정을 불러오는 중",
  "accountMenu.triggerLabel": "{{name}}, {{organization}}",
  "accountMenu.triggerLabelDemo": "{{name}}, {{organization}}, 데모 모드",
  "accountMenu.personal": "개인",
  "accountMenu.demoMode": "데모 모드",
  "accountMenu.demoModeOn": "데모 모드가 켜져 있습니다",
  "accountMenu.demoModeDescription":
    "표시되는 이메일과 지원되는 차트가 프레젠테이션에 맞게 조정됩니다. 계정과 권한은 변경되지 않습니다.",
  "accountMenu.turnOffDemoMode": "데모 모드 끄기",
  "accountMenu.invitations": "초대",
  "accountMenu.joinYourTeam": "팀에 참여",
  "accountMenu.join": "참여",
  "accountMenu.yourWorkspace": "내 워크스페이스",
  "accountMenu.createOrganization": "조직 만들기",
  "accountMenu.organizationName": "조직 이름",
  "accountMenu.create": "만들기",
  "accountMenu.usage": "사용량",
  "accountMenu.getApps": "앱 및 확장 프로그램 받기",
  "accountMenu.back": "뒤로",
  "settingsOrg.general.organization": "조직",
  "settingsOrg.general.name": "이름",
  "settingsOrg.general.nameLocked":
    "소유자와 관리자가 이름을 변경할 수 있습니다.",
  "settingsOrg.general.membership": "멤버십",
  "settingsOrg.general.yourRole": "내 역할",
  "settingsOrg.general.deleteDescription":
    "{{name}}, 멤버, 데이터를 영구적으로 삭제합니다.",
  "settingsOrg.members.removeTitle": "{{name}}님을 제거할까요?",
  "settingsOrg.members.removeDescription":
    "{{org}}에 대한 액세스 권한을 잃습니다. 소유한 항목은 선택한 사람에게 이전됩니다.",
  "settingsOrg.members.roleFor": "{{name}}님의 역할",
  "settingsOrg.members.moreActions": "{{name}}님에 대한 추가 작업",
  "settingsOrg.members.removing": "제거하는 중…",
  "settingsOrg.members.groupsEmpty":
    "멤버를 그룹으로 묶어 앱 액세스를 함께 관리하세요.",
  "settingsOrg.auth.signIn": "로그인",
  "settingsOrg.auth.joining": "참여",
  "settingsOrg.auth.betweenApps": "앱 간",
  "settingsOrg.auth.methodsEmailOnly": "이메일 및 비밀번호.",
  "settingsOrg.auth.methodsEmailAndOne":
    "이메일 및 비밀번호, 그리고 {{method}}.",
  "settingsOrg.auth.methodsEmailAndTwo":
    "이메일 및 비밀번호, {{first}}, {{second}}.",
  "settingsOrg.auth.emailPassword": "이메일 및 비밀번호",
  "settingsOrg.auth.emailPasswordNote": "모든 배포에서 켜져 있습니다.",
  "settingsOrg.auth.methodConfigured": "호스트에서 이 변수로 설정되었습니다.",
  "settingsOrg.auth.methodNotConfigured":
    "설정되지 않았습니다. 호스트에 이 변수를 추가한 다음 다시 배포하세요.",
  "settingsOrg.auth.methodOn": "켜짐",
  "settingsOrg.auth.methodOff": "꺼짐",
  "settingsOrg.auth.requireHint":
    "{{org}}의 모든 사람에게 이 중 하나를 요구하려면 조직 로그인을 사용하세요.",
  "settingsOrg.auth.view": "보기",
  "settingsOrg.auth.close": "닫기",
  "settingsOrg.apps.access": "액세스",
  "settingsOrg.apps.browse": "앱 둘러보기",
  "settingsOrg.apps.defaults": "기본값",
  "settingsOrg.search.domainAutoJoin": "이메일 도메인 자동 참여",
  "settingsOrg.search.roles": "멤버 역할",
  "settingsOrg.learnMore": "자세히 알아보기",
  "settingsOrg.moreInformation": "추가 정보",
  "settingsOrg.general.workspaceUrl": "워크스페이스 URL",
  "settingsOrg.general.workspaceUrlDescription":
    "이 조직의 앱 디렉터리를 배포 간에 연결합니다.",
  "settingsOrg.general.workspaceUrlHelp":
    "다른 배포에서 이 URL을 사용해 워크스페이스 앱을 찾습니다. 멤버를 자동으로 리디렉션하지 않습니다.",
  "settingsOrg.general.editWorkspaceUrl": "워크스페이스 URL 편집",
  "settingsOrg.general.removeWorkspaceUrl": "워크스페이스 URL 제거",
  "settingsOrg.general.setWorkspaceUrl": "URL 설정",
  "settingsOrg.auth.domainDescription":
    "@{{domain}} 이메일을 사용하는 사람을 자동으로 추가합니다.",
  "settingsOrg.auth.domainDescriptionNoDomain":
    "회사 이메일 도메인을 사용하는 사람을 자동으로 추가합니다.",
  "settingsOrg.auth.domainHelp":
    "이 도메인의 이메일로 가입한 사람은 누구나 조직에 참여합니다. 본인의 이메일 도메인만 사용할 수 있으며 무료 이메일 제공업체는 허용되지 않습니다.",
  "settingsOrg.auth.editDomain": "도메인 편집",
  "settingsOrg.auth.removeDomain": "도메인 제거",
  "settingsOrg.auth.sharedSecret": "공유 시크릿",
  "settingsOrg.auth.sharedSecretSet":
    "설정됨. 이 워크스페이스의 앱이 서로를 확인할 수 있습니다.",
  "settingsOrg.auth.sharedSecretNotSet":
    "설정 안 됨. 이 워크스페이스의 앱이 서로를 확인할 수 있습니다.",
  "settingsOrg.auth.memberDelegation": "조직 구성원 신원 위임",
  "settingsOrg.auth.memberDelegationHelp":
    "이 공유 조직 비밀을 보유한 연결된 앱은 이 앱을 호출할 때 현재 구성원 누구의 신원이든 주장할 수 있습니다. 이 앱은 실시간 구성원 명단을 확인하고 위임된 조직 액세스를 구성원 수준 권한으로 제한합니다.",
  "settingsOrg.auth.secretNotSetValue": "설정 안 됨",
  "settingsOrg.auth.manage": "관리",
  "settingsOrg.auth.reveal": "표시",
  "settingsOrg.auth.hide": "숨기기",
  "settingsOrg.auth.regenerate": "다시 생성",
  "settingsOrg.auth.syncToApps": "앱에 동기화",
  "settingsOrg.auth.pasteSecret": "시크릿 붙여넣기",
  "settingsOrg.auth.pasteSecretLabel": "공유 시크릿 붙여넣기",
  "settingsOrg.auth.syncing": "앱에 동기화하는 중…",
  "settingsOrg.auth.syncErrorStatus": "HTTP {{status}}",
  "settingsOrg.invite.emails": "이메일 주소",
  "settingsOrg.invite.emailPlaceholder": "name@company.com",
  "settingsOrg.invite.note": "초대받은 사람은 이 이메일로 로그인해 수락합니다.",
  "settingsOrg.invite.noteNoEmail":
    "초대는 이메일로 발송되지 않으니 각자 이 이메일로 로그인하도록 안내하세요.",
  "settingsOrg.invite.role": "역할",
  "settingsOrg.invite.member": "멤버",
  "settingsOrg.invite.admin": "관리자",
  "settingsOrg.invite.ownerOnlyAdmin":
    "조직 소유자만 관리자를 초대할 수 있습니다.",
  "settingsOrg.invite.removeRow": "제거",
  "settingsOrg.invite.addAnother": "하나 더 추가",
  "settingsOrg.invite.pasteMany": "여러 개 붙여넣기",
  "settingsOrg.invite.importCsv": "CSV 가져오기",
  "settingsOrg.invite.pasteLabel":
    "쉼표, 공백 또는 줄바꿈으로 구분한 이메일을 붙여넣으세요.",
  "settingsOrg.invite.addAsMembers": "멤버로 추가",
  "settingsOrg.invite.addAsAdmins": "관리자로 추가",
  "settingsOrg.invite.add": "추가",
  "settingsOrg.invite.send": "초대 보내기",
  "settingsOrg.invite.sending": "보내는 중…",
  "settingsOrg.invite.invalidEmail": "전체 이메일 주소를 입력하세요.",
  "settingsOrg.invite.csvNoEmails":
    "이 CSV에서 유효한 이메일을 찾지 못했습니다.",
  "settingsOrg.auth.synced_other": "앱 {{count}}개에 동기화했습니다.",
  "settingsOrg.auth.syncedPartial_other":
    "앱 {{count}}개 중 {{succeeded}}개에 동기화했습니다. {{failed}}개는 실패했습니다.",
  "settingsOrg.invite.sent_other": "초대 {{count}}개를 보냈습니다.",
  "settingsOrg.invite.saved_other":
    "초대 {{count}}개를 저장했습니다. 로그인하면 초대가 표시됩니다.",
  "settingsShell.account.addPassword": "비밀번호 추가",
  "settingsShell.account.authenticatorCode": "인증 코드",
  "settingsShell.account.change": "변경",
  "settingsShell.account.changeEmail": "이메일 변경",
  "settingsShell.account.changePassword": "비밀번호 변경",
  "settingsShell.account.confirmPassword": "새 비밀번호 확인",
  "settingsShell.account.currentPassword": "현재 비밀번호",
  "settingsShell.account.deletionDialogDescription":
    "관리자에게 삭제 요청을 보냅니다. 관리자가 검토할 때까지 데이터는 유지됩니다.",
  "settingsShell.account.done": "완료",
  "settingsShell.account.email": "이메일",
  "settingsShell.account.emailChangeError": "확인 메일을 보낼 수 없습니다.",
  "settingsShell.account.emailChangeSent":
    "이메일을 확인하고 안내에 따라 이 변경을 확정하세요.",
  "settingsShell.account.languageAndRegion": "언어 및 지역",
  "settingsShell.account.languageDescription": "모든 기기에 적용됩니다.",
  "settingsShell.account.appearance": "모양",
  "settingsShell.account.theme": "테마",
  "settingsShell.account.themeSystem": "시스템",
  "settingsShell.account.themeLight": "라이트",
  "settingsShell.account.themeDark": "다크",
  "settingsShell.account.themeFamily": "테마 스타일",
  "settingsShell.account.themeFamilyAgentNative": "Agent-Native",
  "settingsShell.account.themeFamilyOriginal": "앱의 원래 색상",
  "settingsShell.account.themeFamilySaveError":
    "테마 스타일을 업데이트하지 못했습니다. 다시 시도하세요.",
  "settingsShell.account.manage": "관리",
  "settingsShell.account.name": "이름",
  "settingsShell.account.nameDescription":
    "Agent-Native 앱 전체에서 사용자를 부를 때 사용됩니다.",
  "settingsShell.account.namePlaceholder": "이름",
  "settingsShell.account.nameSaveError": "이름을 업데이트할 수 없습니다.",
  "settingsShell.account.nameSaved": "이름이 업데이트되었습니다",
  "settingsShell.account.newEmail": "새 이메일",
  "settingsShell.account.newPassword": "새 비밀번호",
  "settingsShell.account.password": "비밀번호",
  "settingsShell.account.passwordDescription":
    "비밀번호를 추가하면 다른 방법으로 계정에 로그인할 수 있습니다.",
  "settingsShell.account.passwordLoadError":
    "로그인 방법을 불러올 수 없습니다.",
  "settingsShell.account.passwordMinLength":
    "{{count}}자 이상의 비밀번호를 선택하세요.",
  "settingsShell.account.passwordMismatch": "비밀번호가 일치하지 않습니다.",
  "settingsShell.account.passwordSaveError":
    "비밀번호를 업데이트할 수 없습니다.",
  "settingsShell.account.passwordSaved": "비밀번호가 업데이트되었습니다",
  "settingsShell.account.photoError": "사진을 업데이트할 수 없습니다.",
  "settingsShell.account.photoUpdated": "사진이 업데이트되었습니다",
  "settingsShell.account.photoRemoved": "사진이 삭제되었습니다",
  "settingsShell.account.removePhoto": "사진 삭제",
  "settingsShell.account.emailDeliveryUnavailable":
    "여기에는 이메일 전송이 설정되어 있지 않습니다",
  "settingsShell.account.profilePhoto": "프로필 사진",
  "settingsShell.account.requestCopyDescription":
    "관리자가 본인 확인 후 후속 조치를 합니다.",
  "settingsShell.account.requestCopyLabel": "내 데이터 사본 요청",
  "settingsShell.account.requestDeletionDescription":
    "관리자가 요청을 완료할 때까지 데이터는 유지됩니다.",
  "settingsShell.account.requestDeletionLabel": "데이터 삭제 요청",
  "settingsShell.account.savePassword": "비밀번호 저장",
  "settingsShell.account.sendConfirmation": "확인 메일 보내기",
  "settingsShell.account.sending": "보내는 중...",
  "settingsShell.account.setUpTwoFactor": "2단계 인증 설정",
  "settingsShell.account.settingUp": "설정 중...",
  "settingsShell.account.signIn": "로그인",
  "settingsShell.account.timezone": "시간대",
  "settingsShell.account.timezoneDescription":
    "타임스탬프와 예약된 자동화에 사용됩니다.",
  "settingsShell.account.turnOffTwoFactor": "2단계 인증 끄기",
  "settingsShell.account.turningOff": "끄는 중...",
  "settingsShell.account.twoFactor": "2단계 인증",
  "settingsShell.account.twoFactorBackupCodes":
    "이 백업 코드를 안전한 곳에 보관하세요. 인증 앱에 접근할 수 없게 되면 각 코드를 한 번씩 사용할 수 있습니다.",
  "settingsShell.account.twoFactorCodeError":
    "인증 앱의 6자리 코드를 입력하세요.",
  "settingsShell.account.twoFactorDescription":
    "인증 앱을 사용해 계정 로그인에 두 번째 단계를 추가합니다.",
  "settingsShell.account.twoFactorDisableError": "2단계 인증을 끌 수 없습니다.",
  "settingsShell.account.twoFactorEnabled": "2단계 인증이 켜져 있습니다.",
  "settingsShell.account.twoFactorLoadError":
    "2단계 인증 설정을 불러올 수 없습니다.",
  "settingsShell.account.twoFactorQrLabel": "2단계 인증 설정 QR 코드",
  "settingsShell.account.twoFactorSaved": "2단계 인증이 활성화되었습니다",
  "settingsShell.account.twoFactorScan":
    "인증 앱으로 이 QR 코드를 스캔한 다음 표시된 코드를 입력하세요.",
  "settingsShell.account.twoFactorSetupError":
    "2단계 인증 설정을 업데이트할 수 없습니다.",
  "settingsShell.account.twoFactorSetupTitle": "2단계 인증 설정",
  "settingsShell.account.uploading": "업로드 중...",
  "settingsShell.account.verifyAndEnable": "확인 후 사용",
  "settingsShell.account.verifying": "확인 중...",
  "settingsShell.account.voiceBatch": "일괄",
  "settingsShell.account.voiceDescription":
    "음성 입력을 받아쓰는 방법을 선택합니다.",
  "settingsShell.account.voiceGoogleRealtime": "Google 실시간",
  "settingsShell.account.voiceInput": "음성 입력",
  "settingsShell.account.voiceLoadError":
    "음성 받아쓰기 설정을 불러올 수 없습니다.",
  "settingsShell.account.voiceMacNative": "Mac 기본",
  "settingsShell.account.voiceSaveError":
    "음성 받아쓰기 설정을 저장할 수 없습니다.",
  "settingsShell.account.yourData": "내 데이터",
  "settingsShell.appFallbackName": "앱",
  "settingsShell.appGroup.adminOnly": "소유자와 관리자만 변경할 수 있습니다",
  "settingsShell.appGroup.automationsCreateTitle": "언제 무엇을 해야 하나요?",
  "settingsShell.appGroup.defaultModel": "기본 모델",
  "settingsShell.appGroup.defaultModelDescription":
    "{{app}}의 새 에이전트 채팅에 사용됩니다. 기본값은 {{model}}입니다.",
  "settingsShell.appGroup.defaultModelDescriptionUnset":
    "{{app}}의 새 에이전트 채팅에 사용됩니다.",
  "settingsShell.appGroup.defaultModelLoadError":
    "기본 모델을 불러오지 못했습니다.",
  "settingsShell.appGroup.defaultModelSaveError":
    "기본 모델을 저장하지 못했습니다. 다시 시도하세요.",
  "settingsShell.appGroup.demoMode": "데모 모드",
  "settingsShell.appGroup.demoModeDescription":
    "프레젠테이션을 위해 이 브라우저에서 샘플 데이터를 사용합니다.",
  "settingsShell.appGroup.labsFootnote":
    "이 새롭고 불안정한 기능에는 버그가 있을 수 있습니다.",
  "settingsShell.appGroup.labsHostDecided":
    "이 설정은 이미 정해져 있어 여기서 변경할 수 없습니다.",
  "settingsShell.appGroup.labsLoadError": "실험실 기능을 불러오지 못했습니다.",
  "settingsShell.appGroup.labsReadError":
    "저장된 선택 항목을 읽을 수 없습니다. 다시 설정하려면 켜기 또는 끄기를 선택하세요.",
  "settingsShell.appGroup.labsSaveError":
    "{{lab}}을(를) 변경하지 못했습니다. 다시 시도하세요.",
  "settingsShell.appGroup.labsShowAll": "모든 Labs 기능 표시",
  "settingsShell.appGroup.labsUseDefault": "기본값 사용",
  "settingsShell.appGroup.mcpAbout":
    "{{app}}을(를) Claude, ChatGPT, Cursor 또는 MCP를 지원하는 AI 앱에 연결하세요. 연결된 앱은 사용자를 대신해 {{app}}에서 작업할 수 있습니다. 앱은 사용자가 볼 수 있는 것만 볼 수 있습니다.",
  "settingsShell.appGroup.mcpFootnote":
    "에이전트가 직접 사용하는 도구는 {{integrations}}에서 확인하세요.",
  "settingsShell.appGroup.newAutomation": "새 자동화",
  "settingsShell.appGroup.retry": "다시 시도",
  "settingsShell.appGroup.thisBrowser": "이 브라우저",
  "settingsShell.appGroup.useDefault": "기본값 사용",
  "settingsShell.appGroup.whatsNewChip":
    "{{app}}의 업데이트입니다. 앱마다 변경 기록이 따로 있습니다.",
  "settingsShell.appGroup.whatsNewEmpty": "아직 업데이트가 없습니다.",
  "settingsShell.appGroup.whatsNewShowFewer": "업데이트 적게 보기",
  "settingsShell.appGroup.whatsNewViewAll": "모든 업데이트 보기",
  "settingsShell.backToApp": "{{app}}(으)로 돌아가기",
  "settingsShell.breadcrumbLabel": "탐색 경로",
  "settingsShell.builder.connect": "Builder.io 사용",
  "settingsShell.builder.connected": "연결됨",
  "settingsShell.builder.connectedTo": "연결됨 · {{space}}",
  "settingsShell.builder.connection": "연결",
  "settingsShell.builder.disconnect": "연결 해제",
  "settingsShell.builder.disconnecting": "연결 해제 중…",
  "settingsShell.builder.disconnectBody":
    "{{org}}에서 자신의 계정을 연결하지 않은 모든 사람에게 영향을 줍니다.",
  "settingsShell.builder.disconnectFailed":
    "Builder.io 연결을 해제하지 못했습니다.",
  "settingsShell.builder.disconnectTitle": "Builder.io 연결을 해제할까요?",
  "settingsShell.builder.grantsFailed":
    "연결 상태를 확인할 수 없습니다. 다시 시도해 주세요.",
  "settingsShell.builder.setupStartFailed":
    "Builder.io 설정을 시작할 수 없습니다. 이 페이지를 새로고침한 후 다시 시도하세요.",
  "settingsShell.builder.setupHostFailed":
    "이 채팅 호스트에서 Builder를 열 수 없습니다. 브라우저 탭에서 앱을 열고 Builder.io 설정을 다시 시도하세요(무료 플랜 제공).",
  "settingsShell.builder.setupFailed":
    "Builder.io 설정이 완료되지 않았습니다. 다시 시도하거나 직접 키를 사용하세요.",
  "settingsShell.builder.loss.defaultStops":
    "조직 제공자를 추가할 때까지 채팅이 중지됩니다.",
  "settingsShell.builder.loss.defaultSwitches":
    "기본 모델이 {{next}}(으)로 바뀝니다.",
  "settingsShell.builder.loss.modelPicker":
    "Builder.io 모델이 모델 선택기에서 사라집니다.",
  "settingsShell.builder.loss.serviceStops":
    "다른 제공업체를 설정할 때까지 중지됩니다.",
  "settingsShell.builder.loss.stops": "작동이 중지됩니다.",
  "settingsShell.builder.loss.uploadsFail":
    "스토리지를 설정할 때까지 업로드가 실패합니다.",
  "settingsShell.builder.manage": "관리",
  "settingsShell.builder.needsReconnect": "다시 연결해야 합니다.",
  "settingsShell.builder.orgFallback": "조직",
  "settingsShell.builder.orgNotConnectedAdmin":
    "연결되지 않았습니다. Builder.io를 사용하면 {{org}}의 모든 사용자가 이용할 수 있습니다.",
  "settingsShell.builder.orgNotConnectedMember":
    "연결되지 않았습니다. 소유자나 관리자가 모두를 위해 Builder.io를 활성화할 수 있습니다.",
  "settingsShell.builder.organization": "조직",
  "settingsShell.builder.personal": "개인",
  "settingsShell.builder.personalConnected": "연결됨. 나만 사용합니다.",
  "settingsShell.builder.personalConnectedOverOrg":
    "연결됨. 조직 연결 대신 나만 사용합니다.",
  "settingsShell.builder.personalConnectedTo":
    "연결됨 · {{space}}. 나만 사용합니다.",
  "settingsShell.builder.personalConnectedToOverOrg":
    "연결됨 · {{space}}. 조직 연결 대신 나만 사용합니다.",
  "settingsShell.builder.personalNotConnected":
    "내 Builder.io 계정을 사용하세요. 나만 사용할 수 있습니다.",
  "settingsShell.builder.personalRestricted":
    "소유자와 관리자가 개인 API 키를 제한했습니다.",
  "settingsShell.builder.personalRestrictedUnused":
    "개인 API 키가 제한된 동안에는 사용되지 않습니다.",
  "settingsShell.builder.reconnect": "다시 연결",
  "settingsShell.builder.retry": "다시 시도",
  "settingsShell.builder.use.aiModel": "AI 모델",
  "settingsShell.builder.use.aiModelDefaultNote": "기본 모델, {{model}}.",
  "settingsShell.builder.use.aiModelNote":
    "Builder.io 모델은 모델 선택기에 있습니다.",
  "settingsShell.builder.use.backgroundAgentsNote":
    "프로덕션에서 코드를 변경합니다.",
  "settingsShell.builder.use.browserAutomationNote":
    "프로덕션에서 에이전트가 브라우저를 사용할 수 있게 합니다.",
  "settingsShell.builder.use.designSystem": "디자인 시스템 인텔리전스",
  "settingsShell.builder.use.designSystemNote":
    "생성된 슬라이드와 디자인을 브랜드에 맞게 유지합니다.",
  "settingsShell.builder.use.embeddings": "임베딩",
  "settingsShell.builder.use.embeddingsNote": "Brain에서 검색.",
  "settingsShell.builder.use.fileStorageNote":
    "새 업로드는 Builder.io에 저장됩니다.",
  "settingsShell.builder.use.images": "이미지 생성",
  "settingsShell.builder.use.imagesNote": "Slides 및 Design.",
  "settingsShell.builder.use.voice": "음성 입력",
  "settingsShell.builder.use.voiceNote": "모든 앱에서 받아쓰기.",
  "settingsShell.builder.usedFor": "사용처",
  "settingsShell.builder.usedForFootnote":
    "Builder.io에서 실행할 항목은 {{link}}에서 선택하세요.",
  "settingsShell.builder.usedForLoadFailed":
    "Builder.io에서 실행되는 서비스를 확인하지 못했습니다.",
  "settingsShell.builder.whatHappens": "영향",
  "settingsShell.channels.about.discord":
    "Discord 슬래시 명령으로 에이전트를 실행합니다.",
  "settingsShell.channels.about.email":
    "에이전트에게 이메일을 보내면 같은 스레드에서 답장합니다.",
  "settingsShell.channels.about.googleDocs":
    "Google Docs 댓글에서 에이전트를 태그하면 답변을 받을 수 있습니다.",
  "settingsShell.channels.about.microsoftTeams":
    "Microsoft Teams에서 에이전트를 멘션하면 그 대화에서 답장합니다.",
  "settingsShell.channels.about.page":
    "{{app}} 에이전트에게 메시지를 보낼 수 있는 곳입니다. 각 앱의 에이전트는 따로 설정합니다.",
  "settingsShell.channels.about.slack":
    "스레드에서 에이전트를 @멘션하거나 DM을 보내면 그 스레드에서 답장합니다.",
  "settingsShell.channels.about.telegram":
    "Telegram 봇으로 에이전트와 채팅합니다.",
  "settingsShell.channels.about.whatsapp":
    "에이전트를 WhatsApp Business에 연결합니다.",
  "settingsShell.channels.action.manage": "관리",
  "settingsShell.channels.action.manageAria": "{{platform}} 관리",
  "settingsShell.channels.action.setUp": "설정",
  "settingsShell.channels.action.setUpAria": "{{platform}} 설정",
  "settingsShell.channels.action.view": "보기",
  "settingsShell.channels.action.viewAria": "{{platform}} 보기",
  "settingsShell.channels.agentIn": "{{platform}}의 에이전트",
  "settingsShell.channels.connection": "연결",
  "settingsShell.channels.copyServiceAccountEmail": "서비스 계정 이메일 복사",
  "settingsShell.channels.copyWebhookUrl": "웹훅 URL 복사",
  "settingsShell.channels.credentials": "자격 증명",
  "settingsShell.channels.developerSite": "개발자 사이트",
  "settingsShell.channels.documentation": "문서",
  "settingsShell.channels.empty": "{{app}}에서 사용할 수 있는 채널이 없습니다.",
  "settingsShell.channels.information": "정보",
  "settingsShell.channels.loadFailed": "채널을 불러오지 못했습니다.",
  "settingsShell.channels.membersFootnote":
    "채널은 소유자와 관리자만 설정할 수 있습니다.",
  "settingsShell.channels.notFound":
    "이 채널은 {{app}}에서 사용할 수 없습니다.",
  "settingsShell.channels.open": "열기",
  "settingsShell.channels.openDocs": "문서 열기",
  "settingsShell.channels.registerWebhook": "등록",
  "settingsShell.channels.removeCredentials.action": "제거",
  "settingsShell.channels.removeCredentials.aria":
    "{{platform}} 자격 증명 제거",
  "settingsShell.channels.removeCredentials.body":
    "이 워크스페이스 자격 증명을 제거하면 배포 환경에도 같은 키가 설정되어 있지 않은 한 에이전트가 {{platform}}에서 모든 사용자에게 답변하지 못할 수 있습니다.",
  "settingsShell.channels.removeCredentials.personalBody":
    "이 작업은 {{platform}}용 개인 자격 증명만 제거합니다. 다른 사용자와 워크스페이스의 자격 증명은 그대로 유지됩니다.",
  "settingsShell.channels.removeCredentials.mixedBody":
    "{{platform}}의 선택한 저장된 자격 증명을 제거합니다. 다른 저장된 자격 증명은 변경되지 않습니다.",
  "settingsShell.channels.removeCredentials.confirm": "제거",
  "settingsShell.channels.removeCredentials.failed":
    "자격 증명을 제거하지 못했습니다.",
  "settingsShell.channels.removeCredentials.removing": "제거 중…",
  "settingsShell.channels.removeCredentials.title":
    "{{platform}} 자격 증명을 제거할까요?",
  "settingsShell.channels.retry": "다시 시도",
  "settingsShell.channels.setup.unreadable":
    "저장된 자격 증명을 읽을 수 없습니다. 대체 값을 입력하세요.",
  "settingsShell.channels.setup.personalCredentialOnly":
    "이렇게 하면 본인 개인 자격 증명만 교체되며, 다른 사용자의 자격 증명은 변경되지 않습니다.",
  "settingsShell.channels.setup.repairUnavailable":
    "이 자격 증명은 다른 설정 영역에서 관리됩니다. 이 채널을 설정하기 전에 해당 영역에서 업데이트하세요.",
  "settingsShell.channels.setup.configurationUnavailable":
    "저장된 채널 자격 증명 일부를 읽을 수 없습니다. 이 채널을 사용 설정하기 전에 교체하세요.",
  "settingsShell.channels.setup.addToEnvironment": "배포 환경에 추가하세요",
  "settingsShell.channels.setup.body":
    "이 값들을 이 배포에 추가한 다음 켜세요.",
  "settingsShell.channels.setup.close": "닫기",
  "settingsShell.channels.setup.failed": "변수를 저장하지 못했습니다.",
  "settingsShell.channels.setup.optional": "선택 사항",
  "settingsShell.channels.setup.replace": "교체",
  "settingsShell.channels.setup.replaceAria": "{{key}} 교체",
  "settingsShell.channels.setup.repairInOwnerSettings":
    "저장된 이 자격 증명은 해당 연동 설정에서 교체하세요.",
  "settingsShell.channels.setup.save": "저장",
  "settingsShell.channels.setup.saveAndTurnOn": "저장하고 켜기",
  "settingsShell.channels.setup.saving": "저장 중…",
  "settingsShell.channels.setup.saved": "저장됨",
  "settingsShell.channels.setup.savedElsewhere": "채널 외부에 저장됨",
  "settingsShell.channels.setup.setInEnvironment": "배포 환경에서 설정",
  "settingsShell.channels.setup.stillMissing":
    "필수 변수가 아직 누락되었습니다.",
  "settingsShell.channels.setup.title": "{{platform}} 설정",
  "settingsShell.channels.shareDocumentsWith": "문서 공유 대상",
  "settingsShell.channels.state.notSetUp": "설정 안 됨",
  "settingsShell.channels.state.off": "꺼짐",
  "settingsShell.channels.state.on": "켜짐",
  "settingsShell.channels.state.unavailable": "사용할 수 없음",
  "settingsShell.channels.status": "상태",
  "settingsShell.channels.toggleFailed":
    "{{platform}}을(를) 업데이트하지 못했습니다.",
  "settingsShell.channels.turnOnAria": "{{platform}} 켜기",
  "settingsShell.channels.unavailable":
    "{{platform}}은(는) {{app}}에서 사용할 수 없습니다.",
  "settingsShell.channels.webhookLocalOnly":
    "{{platform}}이(가) 이 주소에 접근할 수 없습니다. 웹훅 URL을 받으려면 앱의 공개 HTTPS 주소에서 이 페이지를 여세요.",
  "settingsShell.channels.webhookRegistered": "등록됨",
  "settingsShell.channels.webhookRegistration": "웹훅",
  "settingsShell.channels.webhookUrl": "웹훅 URL",
  "settingsShell.channels.category": "카테고리",
  "settingsShell.channels.developer": "개발사",
  "settingsShell.channels.mentionAgent": "에이전트 멘션",
  "settingsShell.channels.rowDescription": "{{about}} {{state}}.",
  "settingsShell.channels.separately": "에이전트는 앱마다 따로 설정합니다.",
  "settingsShell.channels.setUpLocked": "소유자와 관리자만 설정할 수 있습니다",
  "settingsShell.integrationDetail.access.none":
    "공개 서버라서 로그인할 필요가 없습니다.",
  "settingsShell.integrationDetail.access.oauth":
    "에이전트가 내 {{name}} 권한으로 작업하므로 내가 볼 수 있는 것만 봅니다.",
  "settingsShell.integrationDetail.access.token":
    "에이전트가 추가한 액세스 토큰을 사용하므로 그 토큰이 볼 수 있는 것을 봅니다.",
  "settingsShell.integrationDetail.accessToken": "액세스 토큰",
  "settingsShell.integrationDetail.addAccessToken": "액세스 토큰 추가",
  "settingsShell.integrationDetail.tokenCheckFailed":
    "저장된 액세스 토큰을 확인하지 못했습니다.",
  "settingsShell.integrationDetail.tokenCheckRetry": "다시 시도",
  "settingsShell.integrationDetail.callout.adminNeeded":
    "관리자가 설정해야 합니다",
  "settingsShell.integrationDetail.callout.adminNeededBody":
    "{{org}}의 소유자나 관리자에게 {{name}}의 클라이언트 ID와 시크릿을 추가해 달라고 요청하세요. 그러면 내 계정을 연결할 수 있습니다.",
  "settingsShell.integrationDetail.callout.beforeAnyone":
    "누구든 연결하기 전에",
  "settingsShell.integrationDetail.callout.beforeYouConnect": "연결하기 전에",
  "settingsShell.integrationDetail.callout.token": "액세스 토큰으로 연결합니다",
  "settingsShell.integrationDetail.callout.unavailable": "아직 사용할 수 없음",
  "settingsShell.integrationDetail.category": "카테고리",
  "settingsShell.integrationDetail.connected": "{{name}}을(를) 연결했습니다",
  "settingsShell.integrationDetail.copyServerUrl": "서버 URL 복사",
  "settingsShell.integrationDetail.developer": "개발사",
  "settingsShell.integrationDetail.howToCreateToken": "토큰 만드는 방법",
  "settingsShell.integrationDetail.justMe": "나만",
  "settingsShell.integrationDetail.notFound": "이 통합은 카탈로그에 없습니다.",
  "settingsShell.integrationDetail.notFoundTitle": "찾을 수 없음",
  "settingsShell.integrationDetail.prompt.amplitude.1":
    "이번 달 주간 활성 사용자 추세는 어땠어?",
  "settingsShell.integrationDetail.prompt.amplitude.2":
    "가입부터 첫 녹화까지의 퍼널을 만들어 줘",
  "settingsShell.integrationDetail.prompt.amplitude.3":
    "리텐션이 가장 좋은 코호트는?",
  "settingsShell.integrationDetail.prompt.apollo.1":
    "시리즈 B 스타트업의 디자인 책임자를 찾아 줘",
  "settingsShell.integrationDetail.prompt.apollo.2":
    "이 이메일 목록을 보강해 줘",
  "settingsShell.integrationDetail.prompt.apollo.3":
    "이 연락처를 Q4 시퀀스에 추가해 줘",
  "settingsShell.integrationDetail.prompt.asana.1": "이번 주 내 마감 작업은?",
  "settingsShell.integrationDetail.prompt.asana.2":
    "이 녹화의 액션 아이템으로 작업을 만들어 줘",
  "settingsShell.integrationDetail.prompt.asana.3":
    "일정보다 늦어진 프로젝트는?",
  "settingsShell.integrationDetail.prompt.atlassian.1":
    "이 녹화의 액션 아이템으로 Jira 티켓을 만들어 줘",
  "settingsShell.integrationDetail.prompt.atlassian.2":
    "Q4 릴리스를 막고 있는 게 뭐야?",
  "settingsShell.integrationDetail.prompt.atlassian.3":
    "온보딩에 관한 Confluence 페이지를 찾아 줘",
  "settingsShell.integrationDetail.prompt.box.1":
    "Acme의 서명된 계약서를 찾아 줘",
  "settingsShell.integrationDetail.prompt.box.2":
    "Q3 보고서 폴더를 재무팀과 공유해 줘",
  "settingsShell.integrationDetail.prompt.box.3":
    "이번 주 법무 폴더에서 무엇이 바뀌었어?",
  "settingsShell.integrationDetail.prompt.canva.1":
    "이 녹화의 하이라이트로 소셜 게시물을 만들어 줘",
  "settingsShell.integrationDetail.prompt.canva.2":
    "브랜드 키트 색상을 찾아 줘",
  "settingsShell.integrationDetail.prompt.canva.3":
    "최신 프레젠테이션을 PDF로 내보내 줘",
  "settingsShell.integrationDetail.prompt.cloudflare.1":
    "{{host}}를 가리키는 DNS 레코드는?",
  "settingsShell.integrationDetail.prompt.cloudflare.2":
    "지난 1시간의 Worker 오류를 보여 줘",
  "settingsShell.integrationDetail.prompt.cloudflare.3":
    "이 URL의 캐시를 삭제해 줘",
  "settingsShell.integrationDetail.prompt.commonRoom.1":
    "구매 신호를 보이는 회사는?",
  "settingsShell.integrationDetail.prompt.commonRoom.2":
    "Acme에서 우리 커뮤니티에 활발한 사람은?",
  "settingsShell.integrationDetail.prompt.commonRoom.3":
    "주요 계정의 활동을 요약해 줘",
  "settingsShell.integrationDetail.prompt.context7.1":
    "로더에 관한 최신 React Router 문서를 보여 줘",
  "settingsShell.integrationDetail.prompt.context7.2":
    "Drizzle 마이그레이션은 어떻게 설정해?",
  "settingsShell.integrationDetail.prompt.context7.3":
    "최신 Tailwind 릴리스의 새로운 점은?",
  "settingsShell.integrationDetail.prompt.exa.1":
    "agent-native 앱에 관한 최근 기사를 찾아 줘",
  "settingsShell.integrationDetail.prompt.exa.2":
    "{{app}}의 경쟁사를 조사해 줘",
  "settingsShell.integrationDetail.prompt.exa.3":
    "이 페이지를 가져와서 요약해 줘",
  "settingsShell.integrationDetail.prompt.figma.1":
    "이 Figma 파일의 컴포넌트를 요약해 줘",
  "settingsShell.integrationDetail.prompt.figma.2":
    "디자인 시스템의 색상 변수를 나열해 줘",
  "settingsShell.integrationDetail.prompt.figma.3":
    "이 프레임의 레이아웃을 설명해 줘",
  "settingsShell.integrationDetail.prompt.fullstory.1":
    "공유 버튼을 분노 클릭한 세션을 보여 줘",
  "settingsShell.integrationDetail.prompt.fullstory.2":
    "가격 페이지의 불편 사항을 요약해 줘",
  "settingsShell.integrationDetail.prompt.fullstory.3":
    "온보딩의 어디에서 이탈해?",
  "settingsShell.integrationDetail.prompt.github.1":
    "내 리뷰를 기다리는 풀 리퀘스트를 요약해 줘",
  "settingsShell.integrationDetail.prompt.github.2":
    "agent-native에서 Slack 링크 미리보기 관련 이슈를 찾아 줘",
  "settingsShell.integrationDetail.prompt.github.3":
    "이번 주 packages/core에서 무엇이 바뀌었어?",
  "settingsShell.integrationDetail.prompt.gitlab.1":
    "오늘 CI에서 실패한 머지 리퀘스트는?",
  "settingsShell.integrationDetail.prompt.gitlab.2":
    "bug 라벨이 붙은 열린 이슈를 요약해 줘",
  "settingsShell.integrationDetail.prompt.gitlab.3":
    "이번 주 가장 느렸던 파이프라인은?",
  "settingsShell.integrationDetail.prompt.gong.1":
    "Acme와의 마지막 통화를 요약해 줘",
  "settingsShell.integrationDetail.prompt.gong.2": "이번 달 나온 반대 의견은?",
  "settingsShell.integrationDetail.prompt.gong.3": "가격 우려를 언급한 거래는?",
  "settingsShell.integrationDetail.prompt.googleDocs.1":
    "@agent 이 문서의 댓글을 요약해 줘",
  "settingsShell.integrationDetail.prompt.googleDocs.2":
    "@agent 이 댓글에 대한 답장 초안을 써 줘",
  "settingsShell.integrationDetail.prompt.googleDocs.3":
    "@agent 이 메모를 체크리스트로 바꿔 줘",
  "settingsShell.integrationDetail.prompt.grafana.1":
    "지난 하루 동안의 API p95 지연 시간을 차트로 보여 줘",
  "settingsShell.integrationDetail.prompt.grafana.2":
    "오후 2시쯤의 오류 로그를 찾아 줘",
  "settingsShell.integrationDetail.prompt.grafana.3": "이번 주 발생한 알림은?",
  "settingsShell.integrationDetail.prompt.granola.1":
    "어제 디자인 리뷰에서 무엇을 결정했어?",
  "settingsShell.integrationDetail.prompt.granola.2":
    "회의에서 나온 미완료 액션 아이템을 나열해 줘",
  "settingsShell.integrationDetail.prompt.granola.3":
    "Acme와의 통화를 요약해 줘",
  "settingsShell.integrationDetail.prompt.hubspot.1":
    "Acme 거래를 Closed won으로 옮겨 줘",
  "settingsShell.integrationDetail.prompt.hubspot.2":
    "협상 단계에서 멈춘 거래는?",
  "settingsShell.integrationDetail.prompt.hubspot.3":
    "이 통화를 연락처의 메모로 기록해 줘",
  "settingsShell.integrationDetail.prompt.intercom.1":
    "오늘 열린 대화를 요약해 줘",
  "settingsShell.integrationDetail.prompt.intercom.2":
    "SSO에 관한 도움말 문서를 찾아 줘",
  "settingsShell.integrationDetail.prompt.intercom.3":
    "이번 주 고객이 가장 많이 묻는 건?",
  "settingsShell.integrationDetail.prompt.linear.1":
    "깨진 Slack 미리보기 이슈를 만들고 나에게 할당해 줘",
  "settingsShell.integrationDetail.prompt.linear.2":
    "현재 사이클에 남은 게 뭐야?",
  "settingsShell.integrationDetail.prompt.linear.3":
    "이번 주 보고된 버그를 요약해 줘",
  "settingsShell.integrationDetail.prompt.monday.1":
    "이번 스프린트 디자인 보드에 뭐가 있어?",
  "settingsShell.integrationDetail.prompt.monday.2":
    "이 항목을 Done으로 옮겨 줘",
  "settingsShell.integrationDetail.prompt.monday.3": "기한이 지난 항목은?",
  "settingsShell.integrationDetail.prompt.neon.1":
    "테스트용으로 프로덕션 브랜치를 만들어 줘",
  "settingsShell.integrationDetail.prompt.neon.2":
    "이번 주 가장 느린 쿼리를 보여 줘",
  "settingsShell.integrationDetail.prompt.neon.3":
    "메인 데이터베이스 크기는 얼마야?",
  "settingsShell.integrationDetail.prompt.netlify.1":
    "마지막 배포가 왜 실패했어?",
  "settingsShell.integrationDetail.prompt.netlify.2":
    "이번 주 빌드가 실패한 사이트는?",
  "settingsShell.integrationDetail.prompt.netlify.3":
    "이전 프로덕션 배포로 롤백해 줘",
  "settingsShell.integrationDetail.prompt.notion.1":
    "온보딩 체크리스트를 찾아 줘",
  "settingsShell.integrationDetail.prompt.notion.2":
    "이번 주 회의록을 요약해 줘",
  "settingsShell.integrationDetail.prompt.notion.3":
    "이 액션 아이템을 팀 위키에 추가해 줘",
  "settingsShell.integrationDetail.prompt.paypal.1":
    "연체된 인보이스를 나열해 줘",
  "settingsShell.integrationDetail.prompt.paypal.2": "이번 달 거래를 요약해 줘",
  "settingsShell.integrationDetail.prompt.paypal.3":
    "Acme에 보낼 인보이스를 만들어 줘",
  "settingsShell.integrationDetail.prompt.pylon.1":
    "긴급한 열린 이슈가 있는 계정은?",
  "settingsShell.integrationDetail.prompt.pylon.2":
    "최신 Acme 티켓을 요약해 줘",
  "settingsShell.integrationDetail.prompt.pylon.3":
    "이 이슈에 대한 답장 초안을 써 줘",
  "settingsShell.integrationDetail.prompt.semgrep.1":
    "packages/core의 보안 문제를 스캔해 줘",
  "settingsShell.integrationDetail.prompt.semgrep.2":
    "이 발견 사항과 수정 방법을 설명해 줘",
  "settingsShell.integrationDetail.prompt.semgrep.3":
    "이 저장소에 하드코딩된 시크릿이 있어?",
  "settingsShell.integrationDetail.prompt.sentry.1":
    "어제 배포 이후 가장 많은 새 오류는?",
  "settingsShell.integrationDetail.prompt.sentry.2":
    "가장 자주 발생하는 크래시의 스택 트레이스를 보여 줘",
  "settingsShell.integrationDetail.prompt.sentry.3":
    "이 오류는 어느 릴리스에서 생겼어?",
  "settingsShell.integrationDetail.prompt.sigma.1": "매출 대시보드를 찾아 줘",
  "settingsShell.integrationDetail.prompt.sigma.2": "지난달 MRR 변화의 원인은?",
  "settingsShell.integrationDetail.prompt.sigma.3":
    "이 워크북의 주요 지표를 설명해 줘",
  "settingsShell.integrationDetail.prompt.slack.1":
    "이번 주 #design을 요약해 줘",
  "settingsShell.integrationDetail.prompt.slack.2":
    "가격 변경에 관한 스레드를 찾아 줘",
  "settingsShell.integrationDetail.prompt.slack.3":
    "출시에 대해 Camila가 뭐라고 했어?",
  "settingsShell.integrationDetail.prompt.stripe.1": "지난달 매출은 얼마야?",
  "settingsShell.integrationDetail.prompt.stripe.2":
    "이 인보이스의 고객을 찾아 줘",
  "settingsShell.integrationDetail.prompt.stripe.3": "갱신에 실패한 구독은?",
  "settingsShell.integrationDetail.prompt.supabase.1":
    "이번 주 몇 명이 가입했어?",
  "settingsShell.integrationDetail.prompt.supabase.2":
    "recordings 테이블의 스키마를 보여 줘",
  "settingsShell.integrationDetail.prompt.supabase.3":
    "오늘 오류가 난 Edge Functions는?",
  "settingsShell.integrationDetail.prompt.telegram.1":
    "오늘의 녹화를 요약해 줘",
  "settingsShell.integrationDetail.prompt.telegram.2":
    "오후 3시 리뷰를 알려 줘",
  "settingsShell.integrationDetail.prompt.telegram.3":
    "어제 데모 링크를 공유해 줘",
  "settingsShell.integrationDetail.prompt.vercel.1":
    "마지막 프리뷰 배포가 왜 실패했어?",
  "settingsShell.integrationDetail.prompt.vercel.2":
    "프로덕션 배포 로그를 보여 줘",
  "settingsShell.integrationDetail.prompt.vercel.3":
    "이 프로젝트를 가리키는 도메인은?",
  "settingsShell.integrationDetail.prompt.webflow.1":
    "가격 페이지 헤드라인을 업데이트해 줘",
  "settingsShell.integrationDetail.prompt.webflow.2":
    "이번 주 게시된 CMS 항목을 나열해 줘",
  "settingsShell.integrationDetail.prompt.webflow.3":
    "메타 설명이 없는 페이지는?",
  "settingsShell.integrationDetail.prompt.whatsapp.1": "오늘 내 일정은 뭐야?",
  "settingsShell.integrationDetail.prompt.whatsapp.2": "최신 녹화를 요약해 줘",
  "settingsShell.integrationDetail.prompt.whatsapp.3":
    "디자인 리뷰 메모를 보내 줘",
  "settingsShell.integrationDetail.prompt.zapier.1":
    "새 녹화를 Slack의 #design에 게시해 줘",
  "settingsShell.integrationDetail.prompt.zapier.2":
    "새 가입자를 CRM에 추가해 줘",
  "settingsShell.integrationDetail.prompt.zapier.3": "실행할 수 있는 Zap은?",
  "settingsShell.integrationDetail.serverUrl": "서버 URL",
  "settingsShell.integrationDetail.setUp": "설정",
  "settingsShell.integrationDetail.signIn": "로그인",
  "settingsShell.integrationDetail.signInNone": "없음",
  "settingsShell.integrationDetail.tokenHint.figma":
    "Figma에서 개인 액세스 토큰을 만든 다음 여기에 붙여 넣으세요.",
  "settingsShell.integrationDetail.tokenHint.github":
    "GitHub에서 개인 액세스 토큰을 만든 다음 여기에 붙여 넣으세요.",
  "settingsShell.integrationDetail.tokenHint.sentry":
    "Sentry에서 사용자 인증 토큰을 만든 다음 여기에 붙여 넣으세요.",
  "settingsShell.integrationDetail.tokenHint.zapier":
    "Zapier에서 연결을 만든 다음 그 Bearer 토큰을 여기에 붙여 넣으세요.",
  "settingsShell.integrationDetail.tokenPlaceholder": "{{name}} 토큰 붙여 넣기",
  "settingsShell.integrationDetail.who": "사용할 수 있는 사람",
  "settingsShell.integrationDetail.whoMember":
    "{{org}}와 공유는 소유자와 관리자만 할 수 있습니다.",
  "settingsShell.integrationDetail.whoOrgOnly":
    "{{org}}의 모든 사람을 위해 한 번만 연결합니다.",
  "settingsShell.integrationDetail.whoPersonal":
    "각자 자신의 계정을 연결합니다.",
  "settingsShell.integrationDetail.whoShared":
    "공유 연결을 사용하면 {{org}}의 모든 사람이 내 액세스를 사용할 수 있습니다.",
  "settingsShell.clearSearch": "검색 지우기",
  "settingsShell.group.account": "계정",
  "settingsShell.group.agent": "에이전트",
  "settingsShell.group.connections": "연결",
  "settingsShell.group.organization": "조직",
  "settingsShell.interfaceLanguage": "인터페이스 언어",
  "settingsShell.integrations.addCustom": "사용자 지정 통합 추가",
  "settingsShell.integrations.builderDescription":
    "모델 액세스, 브라우저 자동화, 파일 스토리지, 워크스페이스 ID. 무료 요금제가 있습니다.",
  "settingsShell.integrations.builderStatusFailed":
    "연결 상태를 확인할 수 없습니다. 다시 시도해 주세요.",
  "settingsShell.integrations.builderDetailsUnavailable":
    "저장된 Builder 계정 정보 일부를 읽을 수 없습니다.",
  "settingsShell.integrations.category.analytics": "분석",
  "settingsShell.integrations.category.design": "디자인",
  "settingsShell.integrations.category.engineering": "엔지니어링",
  "settingsShell.integrations.category.finance": "재무",
  "settingsShell.integrations.category.other": "기타",
  "settingsShell.integrations.category.productivity": "생산성",
  "settingsShell.integrations.category.sales": "영업",
  "settingsShell.integrations.category.support": "지원",
  "settingsShell.integrations.connectName": "{{name}} 연결",
  "settingsShell.integrations.connectedEmptyDescription":
    "아래에서 도구를 연결하면 에이전트가 채팅에서 사용할 수 있습니다.",
  "settingsShell.integrations.connectedEmptyTitle":
    "아직 연결된 항목이 없습니다",
  "settingsShell.integrations.footnote":
    "에이전트가 사용하는 도구입니다. Claude, ChatGPT, Cursor에서 {{app}}을(를) 사용하려면 {{link}}을(를) 참고하세요.",
  "settingsShell.integrations.moreActions": "{{name}} 추가 작업",
  "settingsShell.integrations.noResults":
    "일치하는 통합이 없습니다. 다른 이름으로 시도해 보세요.",
  "settingsShell.integrations.remove": "제거",
  "settingsShell.integrations.removeFailed":
    "{{name}}을(를) 제거하지 못했습니다.",
  "settingsShell.integrations.removePersonal":
    "에이전트가 더 이상 회원님을 위해 {{name}}을(를) 사용하지 않습니다.",
  "settingsShell.integrations.removeTitle": "{{name}}을(를) 제거할까요?",
  "settingsShell.integrations.removeWorkspace":
    "에이전트가 더 이상 워크스페이스의 모든 사람을 위해 {{name}}을(를) 사용하지 않습니다.",
  "settingsShell.integrations.removing": "제거 중…",
  "settingsShell.integrations.retry": "다시 시도",
  "settingsShell.integrations.seeMoreMany": "{{first}}, {{second}} 외 더 보기",
  "settingsShell.integrations.seeMoreOne": "{{first}} 보기",
  "settingsShell.integrations.seeMoreTwo": "{{first}} 및 {{second}} 보기",
  "settingsShell.integrations.serversLoadFailed":
    "연결된 통합을 불러오지 못했습니다.",
  "settingsShell.learnings": "학습 내용",
  "settingsShell.loading": "설정을 불러오는 중",
  "settingsShell.navLabel": "설정",
  "settingsShell.noResults": "일치하는 설정이 없습니다",
  "settingsShell.openNav": "설정 메뉴 열기",
  "settingsShell.page.apiKeys": "API 키",
  "settingsShell.page.appGeneral": "일반",
  "settingsShell.page.approvals": "승인",
  "settingsShell.page.apps": "앱",
  "settingsShell.page.audit": "감사 로그",
  "settingsShell.page.auth": "인증",
  "settingsShell.page.automations": "자동화",
  "settingsShell.page.channels": "채널",
  "settingsShell.page.creativeContext": "크리에이티브 컨텍스트",
  "settingsShell.page.files": "파일",
  "settingsShell.page.infra": "인프라",
  "settingsShell.page.instructions": "지침",
  "settingsShell.page.integrations": "연동",
  "settingsShell.page.labs": "실험실",
  "settingsShell.page.mcp": "MCP 서버",
  "settingsShell.page.members": "멤버",
  "settingsShell.page.memory": "메모리",
  "settingsShell.page.model": "모델",
  "settingsShell.page.notifications": "알림",
  "settingsShell.page.orgGeneral": "일반",
  "settingsShell.page.preferences": "환경설정",
  "settingsShell.page.profile": "프로필",
  "settingsShell.page.security": "보안",
  "settingsShell.page.skills": "스킬",
  "settingsShell.page.subAgents": "하위 에이전트",
  "settingsShell.page.usage": "사용량",
  "settingsShell.page.whatsNew": "새로운 기능",
  "settingsShell.pagePending": "아직 사용할 수 없습니다",
  "settingsShell.resultsLabel": "설정 검색 결과",
  "settingsShell.search.appDefaultModel": "앱 기본 모델",
  "settingsShell.search.backgroundAgents": "백그라운드 에이전트",
  "settingsShell.search.browserAutomation": "브라우저 자동화",
  "settingsShell.search.webSearch": "웹 검색",
  "settingsShell.search.connectedAgents": "연결된 에이전트",
  "settingsShell.search.database": "데이터베이스",
  "settingsShell.search.defaultModel": "기본 모델",
  "settingsShell.search.demoMode": "데모 모드",
  "settingsShell.search.email": "이메일",
  "settingsShell.search.fileUploads": "파일 업로드 및 저장소",
  "settingsShell.search.hosting": "호스팅",
  "settingsShell.search.maxIterations": "최대 반복 횟수",
  "settingsShell.search.signInMethods": "로그인 방법",
  "settingsShell.search.voiceTranscription": "음성 전사",
  "settingsShell.searchPlaceholder": "설정 검색",
  "settingsShell.unread": "새 항목",
  "settingsResources.personal": "개인",
  "settingsResources.organization": "조직",
  "settingsResources.fromDispatch": "Dispatch에서",
  "settingsResources.readOnly": "읽기 전용",
  "settingsResources.readOnlyHint": "소유자와 관리자만 변경할 수 있습니다",
  "settingsResources.editInDispatch": "Dispatch에서 편집하세요",
  "settingsResources.openDispatch": "Dispatch 열기",
  "settingsResources.allApps": "모든 앱",
  "settingsResources.allAppsHint": "Dispatch가 모든 앱과 공유합니다",
  "settingsResources.dispatchEmpty": "Dispatch에서 공유된 항목이 없습니다",
  "settingsResources.loadFailed": "이 리소스를 불러오지 못했습니다.",
  "settingsResources.moreActions": "추가 작업",
  "settingsResources.open": "열기",
  "settingsResources.download": "다운로드",
  "settingsResources.remove": "제거",
  "settingsResources.removeTitle": "{{name}}을(를) 제거할까요?",
  "settingsResources.removeFailed": "{{name}}을(를) 제거하지 못했습니다.",
  "settingsResources.saveFailed": "{{name}}을(를) 저장하지 못했습니다.",
  "settingsResources.uploadFailed": "{{name}}을(를) 업로드하지 못했습니다.",
  "settingsResources.cancel": "취소",
  "settingsResources.save": "저장",
  "settingsResources.create": "만들기",
  "settingsResources.saving": "저장하는 중",
  "settingsResources.creating": "만드는 중",
  "settingsResources.removing": "제거하는 중",
  "settingsResources.instructions.empty":
    "에이전트에게 함께 일하는 방식을 알려 주세요.",
  "settingsResources.instructions.emptyTitle": "아직 지침이 없습니다",
  "settingsResources.instructions.orgEmpty": "아직 {{org}}의 지침이 없습니다",
  "settingsResources.instructions.add": "지침 추가",
  "settingsResources.instructions.fieldLabel":
    "에이전트가 어떻게 일하길 원하시나요?",
  "settingsResources.instructions.placeholder":
    "답변은 짧게. 미터법 단위를 사용하세요.",
  "settingsResources.instructions.savedAs":
    "개인 리소스에 AGENTS.md로 저장됩니다.",
  "settingsResources.memory.empty":
    "에이전트가 당신에 대해 알게 된 내용을 여기에 저장합니다.",
  "settingsResources.memory.emptyTitle": "아직 메모리가 없습니다",
  "settingsResources.memory.orgEmpty": "아직 공유된 메모리가 없습니다",
  "settingsResources.memory.add": "메모리 추가",
  "settingsResources.learnings.empty":
    "에이전트에게 준 수정 사항은 학습 내용으로 저장됩니다.",
  "settingsResources.learnings.emptyTitle": "아직 학습 내용이 없습니다",
  "settingsResources.learnings.add": "학습 내용 추가",
  "settingsResources.skills.empty":
    "워크플로를 한 번 저장하면 에이전트가 재사용할 수 있습니다.",
  "settingsResources.skills.emptyTitle": "아직 스킬이 없습니다",
  "settingsResources.skills.orgEmpty": "아직 공유된 스킬이 없습니다",
  "settingsResources.skills.add": "스킬 추가",
  "settingsResources.skills.personalHint": "나만 가진 스킬입니다.",
  "settingsResources.skills.orgHint":
    "{{org}}의 모든 사람과 공유됩니다. 스위치는 나에게만 적용됩니다.",
  "settingsResources.skills.orgAdminHint":
    "{{org}}의 모든 사람과 공유됩니다. 관리자이므로 각 스킬이 사람들에게 어떻게 시작될지 선택할 수 있습니다.",
  "settingsResources.skills.dispatchHint":
    "Dispatch는 워크스페이스가 모든 앱이 공유하는 스킬을 보관하는 곳입니다. 여기서 끄면 {{app}}에서만 바뀝니다.",
  "settingsResources.skills.thisApp": "이 앱",
  "settingsResources.skills.forEveryone": "모두",
  "settingsResources.skills.forYou": "나",
  "settingsResources.skills.markRecommended": "권장",
  "settingsResources.skills.markRecommendedHint":
    "누군가 끄지 않으면 켜져 있습니다.",
  "settingsResources.skills.markOptional": "선택",
  "settingsResources.skills.markOptionalHint":
    "누군가 켜지 않으면 꺼져 있습니다.",
  "settingsResources.skills.markRequired": "필수",
  "settingsResources.skills.markRequiredHint":
    "모두에게 켜져 있습니다. 아무도 끄거나 자신의 버전을 사용할 수 없습니다.",
  "settingsResources.skills.recommendedBy": "{{org}} 권장",
  "settingsResources.skills.requiredBy": "{{org}} 필수",
  "settingsResources.skills.requiredHidesOwn":
    "사용되지 않음: {{org}}에서 모두가 공유 버전을 쓰도록 요구합니다",
  "settingsResources.skills.optionalOff": "선택: 켤 때까지 꺼져 있음",
  "settingsResources.skills.optionalOn": "선택: 내가 켰음",
  "settingsResources.skills.switchedOffOn": "{{date}}에 내가 끔",
  "settingsResources.skills.alwaysOn": "항상 켜짐",
  "settingsResources.skills.requiredLockHint":
    "{{org}}에서 필수로 지정해 항상 켜져 있습니다",
  "settingsResources.skills.dispatchClash":
    "Dispatch에도 {{name}}이(가) 있습니다. 에이전트는 이 스킬을 사용하고 Dispatch의 스킬은 건너뜁니다. 둘 다 사용하려면 하나의 이름을 바꾸세요.",
  "settingsResources.skills.dispatchClashRequired":
    "Dispatch의 {{name}}이(가) 필수라서 에이전트는 그 스킬을 사용하고 이 스킬은 건너뜁니다. 둘 다 사용하려면 하나의 이름을 바꾸세요.",
  "settingsResources.skills.choicesLoadFailed":
    "어떤 스킬이 켜져 있는지 불러오지 못해 스위치를 숨겼습니다. 페이지를 새로고침해 다시 시도하세요.",
  "settingsResources.skills.requireChecking":
    "누구에게 영향이 있는지 확인하는 중…",
  "settingsResources.skills.requireCountsFailed":
    "누구에게 영향이 있는지 확인하지 못했습니다.",
  "settingsResources.skills.requireTitle": "{{name}}을(를) 필수로 지정할까요?",
  "settingsResources.skills.makeRequired": "필수로 지정",
  "settingsResources.skills.switchFailed":
    "{{name}}에 대한 선택을 저장하지 못했습니다.",
  "settingsResources.skills.markFailed":
    "{{name}}이(가) 사람들에게 시작되는 방식을 변경하지 못했습니다.",
  "settingsResources.skills.addForMe": "나에게 추가",
  "settingsResources.skills.addForEveryone": "모두에게 추가",
  "settingsResources.skills.import.title": "스킬 추가",
  "settingsResources.skills.import.intro":
    "GitHub 링크나 스킬 텍스트를 붙여 넣거나, 원하는 내용을 적거나, 파일을 끌어다 놓으세요.",
  "settingsResources.skills.import.boxLabel":
    "GitHub 링크, 스킬 텍스트 또는 설명",
  "settingsResources.skills.import.boxPlaceholder":
    "https://github.com/owner/repo, SKILL.md 또는 스킬이 할 일",
  "settingsResources.skills.import.hintGithub":
    "이 링크에 있는 스킬을 나열해 고를 수 있게 합니다.",
  "settingsResources.skills.import.hintSkill":
    "추가하기 전에 스킬을 보여 줍니다.",
  "settingsResources.skills.import.hintDescription":
    "에이전트가 이 설명으로 스킬을 작성합니다.",
  "settingsResources.skills.import.dropHint":
    "폴더, ZIP, Claude .skill 파일 또는 SKILL.md를 여기에 끌어다 놓으세요",
  "settingsResources.skills.import.chooseFiles": "파일 선택",
  "settingsResources.skills.import.chooseFolder": "폴더 선택",
  "settingsResources.skills.import.cancel": "취소",
  "settingsResources.skills.import.findSkills": "스킬 찾기",
  "settingsResources.skills.import.preview": "미리 보기",
  "settingsResources.skills.import.askAgent": "에이전트에게 작성 맡기기",
  "settingsResources.skills.import.yourFiles": "선택한 파일",
  "settingsResources.skills.import.pastedText": "붙여 넣은 텍스트",
  "settingsResources.skills.import.found_one":
    "{{source}}에서 스킬 {{count}}개를 찾았습니다.",
  "settingsResources.skills.import.found_other":
    "{{source}}에서 스킬 {{count}}개를 찾았습니다.",
  "settingsResources.skills.import.noneFound":
    "{{source}}에서 스킬을 찾지 못했습니다. 스킬은 SKILL.md 파일이 들어 있는 폴더입니다.",
  "settingsResources.skills.import.listLabel": "찾은 스킬",
  "settingsResources.skills.import.files_one": "파일 {{count}}개",
  "settingsResources.skills.import.files_other": "파일 {{count}}개",
  "settingsResources.skills.import.flagsIntro":
    "추가하기 전에 표시된 줄을 읽어 보세요. 문제가 없을 수도 있지만, 스킬에는 직접 쓰지 않은 지시가 들어 있을 수 있습니다.",
  "settingsResources.skills.import.flagHidden":
    "{{path}} {{line}}번째 줄에 숨겨진 문자가 있습니다",
  "settingsResources.skills.import.flagOverride":
    "{{path}} {{line}}번째 줄에 에이전트에게 지시를 무시하라는 문구가 있습니다",
  "settingsResources.skills.import.flagNetwork":
    "인터넷에 접속하는 스크립트: {{path}}, {{line}}번째 줄",
  "settingsResources.skills.import.skippedBinary_one":
    "텍스트가 아닌 파일 {{count}}개를 건너뛰었습니다.",
  "settingsResources.skills.import.skippedBinary_other":
    "텍스트가 아닌 파일 {{count}}개를 건너뛰었습니다.",
  "settingsResources.skills.import.skippedOutside_one":
    "어떤 스킬에도 속하지 않은 파일 {{count}}개를 건너뛰었습니다.",
  "settingsResources.skills.import.skippedOutside_other":
    "어떤 스킬에도 속하지 않은 파일 {{count}}개를 건너뛰었습니다.",
  "settingsResources.skills.import.back": "뒤로",
  "settingsResources.skills.import.added": "{{name}}을(를) 추가했습니다",
  "settingsResources.skills.import.addedMany_one":
    "스킬 {{count}}개를 추가했습니다",
  "settingsResources.skills.import.addedMany_other":
    "스킬 {{count}}개를 추가했습니다",
  "settingsResources.skills.import.empty": "파일을 찾지 못했습니다.",
  "settingsResources.skills.import.oneZip":
    "ZIP 또는 .skill 파일은 한 번에 하나씩 추가하세요.",
  "settingsResources.skills.import.readFailed":
    "{{name}}을(를) 읽지 못했습니다.",
  "settingsResources.skills.import.timedOut":
    "읽는 데 시간이 너무 오래 걸렸습니다. 다시 시도하거나 스킬 하나의 폴더 링크를 붙여 넣으세요.",
  "settingsResources.skills.import.tooManyFiles":
    "파일이 {{files}}개로, 최대 300개를 넘습니다.",
  "settingsResources.skills.import.tooLarge":
    "파일 크기 합계가 {{size}}로, 최대 10MB를 넘습니다.",
  "settingsResources.skills.import.connectGithub": "GitHub 연결",
  "settingsResources.skills.flagged_one": "경고 {{count}}개",
  "settingsResources.skills.flagged_other": "경고 {{count}}개",
  "settingsResources.skills.flaggedHint":
    "추가할 때 경고가 표시되었습니다. 이 스킬을 쓰기 전에 이 줄들을 확인하세요.",
  "settingsResources.skills.offFor_other": "{{count}}명 중 {{off}}명이 끔",
  "settingsResources.skills.onFor_other": "{{count}}명 중 {{on}}명이 켬",
  "settingsResources.skills.ownVersions_other":
    "{{count}}명이 자신의 버전을 사용 중",
  "settingsResources.skills.requireTurnsBackOn_other":
    "이 스킬을 끈 {{count}}명에게 다시 켜집니다.",
  "settingsResources.skills.requireTurnsOn_other":
    "이 스킬을 켜지 않은 {{count}}명에게 켜집니다.",
  "settingsResources.skills.requireOwnVersions_other":
    "자신의 버전이 있는 {{count}}명은 대신 {{org}}의 텍스트를 받습니다. 각자의 버전은 보관되며, 나중에 이 설정을 바꾸면 다시 돌아옵니다.",
  "settingsResources.skills.requireOwnVersionsDispatch_other":
    "자신의 버전이 있는 {{count}}명은 대신 Dispatch의 텍스트를 받습니다. 각자의 버전은 보관되며, 나중에 이 설정을 바꾸면 다시 돌아옵니다.",
  "settingsResources.files.empty":
    "파일을 추가해 에이전트에게 더 많은 컨텍스트를 제공하세요.",
  "settingsResources.files.emptyTitle": "아직 파일이 없습니다",
  "settingsResources.files.orgEmpty": "아직 공유된 파일이 없습니다",
  "settingsResources.files.add": "파일 추가",
  "settingsResources.files.upload": "파일 업로드",
  "settingsResources.files.create": "파일 만들기",
  "settingsInfra.setup": "설정",
  "settingsInfra.services": "서비스",
  "settingsInfra.environment": "환경",
  "settingsInfra.builderConnected":
    "연결됨. Builder.io로 표시된 모든 서비스는 계정 크레딧으로 작동합니다.",
  "settingsInfra.builderNotConnected":
    "연결되지 않았습니다. 각 서비스를 직접 설정하거나 Builder.io를 사용해 계정 크레딧을 적용하세요.",
  "settingsInfra.builderOverrideDescription":
    "배포 대체 설정을 사용할 수 있습니다. 이를 재정의하려면 내 Builder.io 계정을 사용하세요.",
  "settingsInfra.builderStorageHint":
    "객체 스토리지는 업로드 파일을 보존하고 스레드 전체에서 URL을 재사용할 수 있게 합니다. 아래에서 Builder.io 또는 S3 호환 버킷을 사용하세요.",
  "settingsInfra.storageBuilderGrantMissing":
    "Builder.io가 연결되어 있지만 아직 업로드 파일을 저장할 수 없습니다. 업로드 권한을 부여하려면 다시 연결하거나 아래에서 버킷을 설정하세요.",
  "settingsInfra.storageBuilderStatusUnknown":
    "Builder.io 업로드 권한을 확인할 수 없습니다. 다시 시도하거나 아래에서 버킷을 설정하세요.",
  "settingsInfra.reconnectBuilderUploads": "업로드 권한 부여",
  "settingsInfra.builderUnknown": "Builder.io 연결을 확인할 수 없습니다.",
  "settingsInfra.manage": "관리",
  "settingsInfra.connect": "연결",
  "settingsInfra.connecting": "연결 중…",
  "settingsInfra.setUp": "설정",
  "settingsInfra.view": "보기",
  "settingsInfra.retry": "다시 시도",
  "settingsInfra.close": "닫기",
  "settingsInfra.cancel": "취소",
  "settingsInfra.save": "저장",
  "settingsInfra.saving": "저장 중…",
  "settingsInfra.required": "필수",
  "settingsInfra.recommended": "권장",
  "settingsInfra.optional": "선택",
  "settingsInfra.builderRecommended":
    "아래의 모든 서비스를 Builder.io 계정 크레딧으로 사용하세요. 무료 요금제가 있습니다.",
  "settingsInfra.builderOnly": "Builder.io 전용",
  "settingsInfra.rowDescription": "{{source}} · {{use}}",
  "settingsInfra.notSetUp": "설정되지 않음",
  "settingsInfra.availableWithBuilder": "Builder.io로 사용 가능",
  "settingsInfra.loadFailed": "불러올 수 없습니다.",
  "settingsInfra.aiModel": "AI 모델",
  "settingsInfra.useEveryApp": "모든 앱",
  "settingsInfra.storageBucket": "{{provider}}, 버킷 {{bucket}}",
  "settingsInfra.useUploads": "모든 앱의 업로드",
  "settingsInfra.storageTitle": "파일 저장소",
  "settingsInfra.storageIntro":
    "새 업로드는 버킷에 저장됩니다. 기존 파일은 그대로 유지됩니다.",
  "settingsInfra.voice": "음성 입력",
  "settingsInfra.images": "이미지 생성",
  "settingsInfra.embeddings": "임베딩",
  "settingsInfra.useVoice": "모든 앱의 받아쓰기",
  "settingsInfra.useImages": "Slides 및 Design",
  "settingsInfra.useEmbeddings": "Brain 검색",
  "settingsInfra.whyVoice":
    "음성을 텍스트로 바꿉니다. 입력은 이것 없이도 항상 작동합니다.",
  "settingsInfra.whyImages": "슬라이드와 디자인용 이미지를 생성합니다.",
  "settingsInfra.whyEmbeddings":
    "의미 기반 검색을 개선합니다. 키워드 검색은 이것 없이도 작동합니다.",
  "settingsInfra.semanticSearch": "의미 기반 검색",
  "settingsInfra.semanticSearchOn":
    "단어뿐 아니라 의미로도 페이지를 찾습니다. 페이지 텍스트와 검색어는 임베딩 제공업체로 전송됩니다.",
  "settingsInfra.semanticSearchOff":
    "꺼짐. 검색은 단어만 찾으며, 페이지 텍스트는 임베딩 제공업체로 전송되지 않습니다.",
  "settingsInfra.semanticSearchUnknown":
    "의미 기반 검색이 켜져 있는지 확인할 수 없습니다.",
  "settingsInfra.semanticSearchTurnedOn":
    "의미 기반 검색이 켜졌습니다. 기존 페이지는 백그라운드에서 색인됩니다.",
  "settingsInfra.semanticSearchTurnedOff":
    "의미 기반 검색이 꺼졌습니다. 저장된 페이지 벡터가 삭제되었습니다.",
  "settingsInfra.semanticSearchSaveFailed":
    "의미 기반 검색을 변경할 수 없습니다.",
  "settingsInfra.designSystem": "디자인 시스템 인텔리전스",
  "settingsInfra.whyDesignSystem":
    "생성된 슬라이드와 디자인을 브랜드에 맞게 유지합니다.",
  "settingsInfra.whyBackground": "프로덕션에서 코드를 변경합니다.",
  "settingsInfra.whyBrowser":
    "에이전트가 프로덕션에서 브라우저를 사용할 수 있게 합니다.",
  "settingsInfra.whyWebSearch": "최신 공개 정보와 공식 문서를 찾습니다.",
  "settingsInfra.provider": "제공업체",
  "settingsInfra.keyOrg": "조직의 {{provider}} 키를 사용합니다.",
  "settingsInfra.manageKey": "키 관리",
  "settingsInfra.keyPersonal":
    "{{provider}} 키는 개인 키입니다. 서비스에는 조직 키가 필요합니다.",
  "settingsInfra.keyNone":
    "서비스는 조직 키를 사용하며, 아직 {{provider}} 키가 없습니다.",
  "settingsInfra.keyUnavailable":
    "조직의 {{provider}} 키를 확인할 수 없습니다.",
  "settingsInfra.useBuilder": "Builder.io 사용",
  "settingsInfra.addNamed": "{{provider}} 추가",
  "settingsInfra.serviceSaved":
    "{{service}}에서 이제 {{provider}}를 사용합니다.",
  "settingsInfra.serviceSaveFailed": "{{service}}을(를) 변경할 수 없습니다.",
  "settingsInfra.reindex":
    "기존 항목이 의미 기반 검색에 포함되도록 Brain을 다시 인덱싱하세요.",
  "settingsInfra.variables": "필수 변수",
  "settingsInfra.databaseHosted":
    "{{name}}, 호스트에서 설정됨. 모든 앱이 공유합니다.",
  "settingsInfra.databaseHostedSingle": "{{name}}, 호스트에서 설정됨.",
  "settingsInfra.databaseLocal":
    "이 컴퓨터의 {{name}}. 배포하기 전에 호스트에서 DATABASE_URL을 설정하세요.",
  "settingsInfra.databaseMissing":
    "설정되지 않음. 호스트에서 DATABASE_URL을 설정하세요.",
  "settingsInfra.hostingWorkspace":
    "{{host}}. 워크스페이스가 각 앱을 고유한 주소에 배포합니다.",
  "settingsInfra.hostingSingle": "{{host}}, {{address}}.",
  "settingsInfra.hostingPlain": "{{host}}.",
  "settingsInfra.hostOwnServer": "자체 서버",
  "settingsInfra.hostThisComputer": "이 컴퓨터",
  "settingsInfra.variablesSet": "{{keys}}이(가) 호스트에 설정되어 있습니다.",
  "settingsInfra.variablesMissing": "호스트에서 {{keys}}을(를) 설정하세요.",
  "settingsInfra.dbConnected": "연결됨",
  "settingsInfra.dbLocal": "이 컴퓨터",
  "settingsInfra.notSet": "설정되지 않음",
  "settingsInfra.set": "설정됨",
  "settingsInfra.dbIntro":
    "모든 앱은 시작하기 전에 데이터베이스를 읽으므로 호스트에서 한 번만 설정합니다. 다른 데이터베이스로 옮기려면:",
  "settingsInfra.dbStep1":
    "Neon, Supabase 또는 다른 Postgres 호스트에서 Postgres 데이터베이스를 만드세요.",
  "settingsInfra.dbStep2":
    "호스트 환경에서 {{key}}을(를) 해당 연결 문자열로 설정하세요.",
  "settingsInfra.dbStep3":
    "다시 배포하세요. 마이그레이션은 배포 중에 실행됩니다.",
  "settingsInfra.dbOwn":
    "앱 하나에 별도 데이터베이스를 주려면 {{key}} 같은 해당 앱 전용 변수를 설정하세요.",
  "settingsInfra.hostIntroWorkspace":
    "워크스페이스가 각 앱을 고유한 주소에 배포합니다. Vercel, Cloudflare 또는 자체 서버에서 호스팅하려면:",
  "settingsInfra.hostIntro":
    "Vercel, Cloudflare 또는 자체 서버에서 호스팅하려면:",
  "settingsInfra.hostStep1":
    "{{key}}(으)로 대상을 선택하세요. 예: vercel, cloudflare_module, node.",
  "settingsInfra.hostStep2":
    "새 호스트에 {{keys}}을(를) 포함한 같은 환경을 설정하세요.",
  "settingsInfra.hostStep3":
    "배포하세요. 워크스페이스에서는 모든 앱을 빌드하고 게시 명령을 출력합니다:",
  "settingsInfra.envIntro":
    "모든 앱은 시작하기 전에 이 값을 읽습니다. 호스트에서 한 번 설정한 뒤 다시 배포하세요.",
  "settingsInfra.varDatabaseUrl": "Postgres 연결 문자열입니다.",
  "settingsInfra.varA2a":
    "이 워크스페이스의 앱이 서로 호출할 수 있게 합니다. 워크스페이스에서는 BETTER_AUTH_SECRET이 설정되지 않았을 때 로그인 세션에도 서명합니다.",
  "settingsInfra.varBetterAuth":
    "로그인 세션에 서명합니다. 임의의 문자 32자 이상을 사용하세요.",
  "settingsInfra.varAppUrl":
    "호스트가 앱에 공개 URL을 알려 줄 수 없을 때만 필요합니다.",
  "settingsInfra.varEncryption":
    "설정에 저장된 키를 암호화합니다. 없으면 워크스페이스가 A2A_SECRET에서 키를 파생합니다.",
  "settingsInfra.varEncryptionSingle":
    "설정에 저장된 키를 암호화합니다. 없으면 앱이 BETTER_AUTH_SECRET에서 키를 파생합니다.",
  "settingsInfra.varWeak": "너무 짧습니다. 임의의 문자 32자 이상을 사용하세요.",
  "settingsInfra.varWeakLabel": "너무 짧음",
  "settingsInfra.generateSecret": "시크릿을 생성하려면:",
  "settingsInfra.copy": "복사",
  "settingsInfra.copied": "복사됨",
  "settingsInfra.copyFailed": "복사할 수 없습니다.",
  "settingsApiKeys.addKey": "키 추가",
  "settingsApiKeys.adding": "추가 중…",
  "settingsApiKeys.availableTo": "사용 가능 대상",
  "settingsApiKeys.deleteKey": "키 삭제",
  "settingsApiKeys.deleting": "삭제 중…",
  "settingsApiKeys.deleteTitle": "{{name}}을(를) 삭제할까요?",
  "settingsApiKeys.everyoneIn": "{{org}}의 모든 사용자",
  "settingsApiKeys.getKey": "키 받기",
  "settingsApiKeys.hideKeys": "키 숨기기",
  "settingsApiKeys.justMe": "나만",
  "settingsApiKeys.keyAdded": "키를 추가했습니다",
  "settingsApiKeys.keyDeleted": "키를 삭제했습니다",
  "settingsApiKeys.loadFailed": "키를 불러오지 못했습니다.",
  "settingsApiKeys.manageKey": "{{name}} 관리",
  "settingsApiKeys.managedKeys": "연동에서 관리",
  "settingsApiKeys.managedName": "이 키는 {{owner}}에서 관리합니다.",
  "settingsApiKeys.managedTooltip":
    "{{owner}}에서 생성하고 교체합니다. 연결 해제도 그곳에서 하세요.",
  "settingsApiKeys.membersLocked":
    "소유자와 관리자만 {{org}}와(과) 키를 공유할 수 있습니다.",
  "settingsApiKeys.modelFootnote": "자체 모델 제공업체를 사용하려면 {{link}}.",
  "settingsApiKeys.modelFootnoteLink": "모델에서 추가하세요",
  "settingsApiKeys.name": "이름",
  "settingsApiKeys.noKeys": "아직 키가 없습니다",
  "settingsApiKeys.noKeysDescription":
    "키를 추가하면 앱과 에이전트가 서비스에 접근할 수 있습니다.",
  "settingsApiKeys.orgKeys": "조직 키",
  "settingsApiKeys.providerInModel":
    "{{provider}}은(는) {{link}}에서 추가하세요.",
  "settingsApiKeys.replaceTitle": "{{name}} 교체",
  "settingsApiKeys.replaceValue": "값 교체",
  "settingsApiKeys.saving": "저장 중…",
  "settingsApiKeys.showKeys_other": "키 {{count}}개 표시",
  "settingsApiKeys.test": "테스트",
  "settingsApiKeys.testPassed": "저장된 값이 작동합니다.",
  "settingsApiKeys.usedBy": "사용처: {{link}}",
  "settingsApiKeys.value": "값",
  "settingsApiKeys.valueReplaced": "값을 교체했습니다",
  "settingsApiKeys.yourKeys": "내 키",
  "settingsModel.addEndpoint": "엔드포인트 URL 추가",
  "settingsModel.addNamed": "{{provider}} 추가",
  "settingsModel.addProvider": "공급자 추가",
  "settingsModel.adding": "추가하는 중",
  "settingsModel.affectsOrg": "{{org}}의 모든 사용자에게 영향을 줍니다.",
  "settingsModel.affectsYou": "나에게만 영향을 줍니다.",
  "settingsModel.allApps": "모든 앱",
  "settingsModel.apiKey": "API 키",
  "settingsModel.builderConnected": "연결됨 · {{space}}",
  "settingsModel.builderConnectedPlain": "연결됨",
  "settingsModel.builderOrgNotConnectedAdmin":
    "연결되지 않았습니다. Builder.io를 사용하면 {{org}}의 모든 사용자가 이용할 수 있습니다.",
  "settingsModel.builderOrgNotConnectedMember":
    "연결되지 않았습니다. 소유자나 관리자가 모두를 위해 Builder.io를 활성화할 수 있습니다.",
  "settingsModel.builderPersonalConnect":
    "내 Builder.io 계정을 사용해 계정 크레딧에 액세스하세요.",
  "settingsModel.builderPersonalInsteadOfOrg":
    "조직 연결 대신 내 Builder.io 계정을 사용하세요.",
  "settingsModel.builderPersonalOverOrg":
    "연결됨 · {{space}}. 조직 연결 대신 사용됩니다.",
  "settingsModel.builderPersonalOverOrgPlain":
    "연결됨. 조직 연결 대신 사용됩니다.",
  "settingsModel.builderOrgOverPersonal":
    "연결됨. 대신 조직 연결이 사용됩니다.",
  "settingsModel.builderUnknown": "Builder.io 연결을 확인할 수 없습니다.",
  "settingsModel.cancel": "취소",
  "settingsModel.change": "변경",
  "settingsModel.chatgptConnected": "연결됨",
  "settingsModel.chatgptDescription":
    "ChatGPT 요금제로 사용 가능한 OpenAI 모델을 이용하세요.",
  "settingsModel.chatgptPopupBlocked":
    "이 사이트의 팝업을 허용한 다음 다시 시도하세요.",
  "settingsModel.chatgptTitle": "ChatGPT 요금제 액세스",
  "settingsModel.chatgptAddAccount": "다른 계정 추가",
  "settingsModel.chatgptConnecting": "연결 중…",
  "settingsModel.chatgptContinue": "ChatGPT로 계속",
  "settingsModel.chatgptDisconnect": "연결 해제",
  "settingsModel.chatgptDisconnectTitle": "ChatGPT 연결을 해제할까요?",
  "settingsModel.chatgptDisconnectDescription":
    "{{account}} 계정이 이 앱에서 로그아웃되고 에이전트가 ChatGPT 요금제를 더 이상 사용하지 않습니다. 언제든 다시 로그인할 수 있습니다.",
  "settingsModel.chatgptDisconnecting": "연결 해제하는 중…",
  "settingsModel.chatgptRemoveLegacySignIn": "이전 로그인 삭제",
  "settingsModel.chatgptLegacySignInDetails":
    "이전 ChatGPT 로그인이 저장되어 있습니다. 공식 흐름에서는 사용할 수 없습니다.",
  "settingsModel.chatgptManageAccess": "ChatGPT에서 관리",
  "settingsModel.chatgptRemoteRevocationUnconfirmed":
    "여기서는 연결을 해제했습니다. ChatGPT에서는 액세스가 계속 유지될 수 있습니다.",
  "settingsModel.chatgptLocalOnly":
    "오픈 소스 앱은 loopback callback을 사용해 로컬에서 실행하면 신청 없이 이용할 수 있으며, 파트너 신청은 필요하지 않습니다. *.agent-native.com에서 호스팅되는 앱에는 운영자 승인과 호스팅 callback이 필요합니다.",
  "settingsModel.chatgptPersonalScopeOnly":
    "ChatGPT 플랜 액세스에는 개인 계정을 사용하세요. 로컬 개발에서는 로그인하기 전에 access.autoCreateDefaultOrg를 false로 설정하세요.",
  "settingsModel.chatgptScopeUnresolved":
    "앱에서 계정 범위를 확인할 수 없습니다. 로컬 설정을 완료한 다음 설정을 새로고침하세요.",
  "settingsModel.chatgptNoDirectUse":
    "이 ChatGPT 계정을 사용하려면 다시 연결하고 모델 직접 액세스를 허용하세요.",
  "settingsModel.chatgptReconnect": "다시 연결",
  "settingsModel.chatgptSelectAccount": "ChatGPT 계정",
  "settingsModel.chatgptUsageLimit": "ChatGPT 요금제 사용 한도에 도달했습니다.",
  "settingsModel.t3CodeTitle": "T3 Code",
  "settingsModel.t3CodeDescription":
    "댓글에서 Claude Code와 Codex를 태그하세요. T3 Code를 통해 내 컴퓨터에서 내 요금제로 실행됩니다.",
  "settingsModel.t3CodeConnect": "연결",
  "settingsModel.t3CodeReadOnly": "읽기 전용",
  "settingsModel.t3CodeCanStart": "스레드 시작 가능",
  "settingsModel.t3CodeReadOnlyHint":
    "읽기 전용으로는 스레드를 시작할 수 없습니다. 다시 연결하고 Supervised 이상을 선택해야 에이전트가 답할 수 있습니다.",
  "settingsModel.t3CodeNoAgents":
    "T3 Code에 로그인된 Claude Code나 Codex가 없습니다.",
  "settingsModel.t3CodeSignInAgain":
    "{{date}}에 T3가 다시 로그인하라고 요청합니다.",
  "settingsModel.t3CodeReconnectHint":
    "T3 Code가 이 로그인을 종료했습니다. 다시 연결하면 에이전트를 다시 태그할 수 있습니다.",
  "settingsModel.t3CodeUnreachable":
    "T3 Code에 연결할 수 없습니다. 실행 중인지, 이 컴퓨터에서 T3 Connect가 켜져 있는지 확인하세요.",
  "settingsModel.t3CodeDialogTitle": "T3 Code 연결",
  "settingsModel.t3CodeDialogDescription":
    "태그는 내 컴퓨터의 T3 Code로 전달됩니다. Claude Code와 Codex 로그인 정보는 그곳에 남고, 이 앱은 볼 수 없습니다.",
  "settingsModel.t3CodeDialogStep1":
    "에이전트를 실행할 컴퓨터의 T3 Code에서 Settings › Sharing & access를 열고 Use in another app (MCP)를 선택한 다음 Something else…를 골라 URL을 복사하세요.",
  "settingsModel.t3CodeDialogStep2":
    "여기에 붙여 넣으세요. 이 앱이 내 컴퓨터에 닿으려면 T3 Connect가 켜져 있어야 합니다.",
  "settingsModel.t3CodeAddressLabel": "T3 Code의 MCP URL",
  "settingsModel.t3CodeAccessHint":
    "다음 단계에서 T3 Code가 이 앱에 허용할 작업을 묻습니다. 에이전트가 답할 수 있도록 Supervised 이상을 선택하세요.",
  "settingsModel.t3CodeContinue": "T3 Code로 계속",
  "settingsModel.t3CodeChecking": "확인 중…",
  "settingsModel.t3CodeAddressHttp":
    "T3 Connect가 제공하는 https 주소를 사용하세요. 일반 http 주소로는 로그인을 마칠 수 없습니다.",
  "settingsModel.t3CodeAddressInvalid":
    "웹 주소가 아닙니다. T3 Code의 Copy MCP URL로 복사하세요.",
  "settingsModel.t3CodeAddressNotMcp":
    "주소는 /mcp로 끝나야 합니다. T3 Code의 Copy MCP URL로 복사하세요.",
  "settingsModel.t3CodeAddressUnreachable":
    "그 주소로 T3 Code에 연결할 수 없습니다. T3 Code에서 이 컴퓨터의 T3 Connect를 켜고 Copy MCP URL이 주는 주소를 사용하세요.",
  "settingsModel.t3CodeDisconnectTitle": "T3 Code 연결을 해제할까요?",
  "settingsModel.t3CodeDisconnectDescription":
    "Claude Code와 Codex가 @ 메뉴에서 사라지고, T3 Code에 이 로그인 종료를 요청합니다. 언제든 다시 연결할 수 있습니다.",
  "settingsModel.checkAgain": "다시 확인",
  "settingsModel.checkedJustNow": "방금 확인했습니다.",
  "settingsModel.checkedOn": "{{date}}에 확인했습니다.",
  "settingsModel.checking": "{{provider}}에서 키를 확인하는 중",
  "settingsModel.checkingEndpoint": "엔드포인트를 확인하는 중",
  "settingsModel.checkingOllama": "설치된 모델을 확인하는 중…",
  "settingsModel.checkingSaved": "저장된 키를 확인하는 중",
  "settingsModel.chooseModel": "모델 선택",
  "settingsModel.clear": "지우기",
  "settingsModel.defaultModelDescription":
    "앱에서 따로 설정하지 않으면 모든 앱에서 사용됩니다.",
  "settingsModel.defaultModelNeedsProvider":
    "기본 모델을 선택하려면 공급자를 추가하세요.",
  "settingsModel.disconnect": "연결 해제",
  "settingsModel.effectDefaultStops":
    "다른 공급자를 설정할 때까지 채팅이 중지됩니다.",
  "settingsModel.effectDefaultSwitches": "기본 모델이 {{next}}(으)로 바뀝니다.",
  "settingsModel.effectKeepsOrg": "조직 키로 계속 작동합니다.",
  "settingsModel.effectKeepsVault": "Vault 키로 계속 작동합니다.",
  "settingsModel.effectKeepsWorkspace": "워크스페이스 키로 계속 작동합니다.",
  "settingsModel.effectModelsLeave":
    "{{provider}} 모델이 모델 선택기에서 사라집니다.",
  "settingsModel.emptyAskAdmin": "소유자나 관리자에게 추가를 요청하세요.",
  "settingsModel.emptyDescription":
    "에이전트가 응답하려면 공급자가 필요합니다.",
  "settingsModel.emptyDescriptionBuilder":
    "에이전트가 응답하려면 공급자가 필요합니다. 모델 액세스, 브라우저 자동화, 파일 스토리지, 워크스페이스 ID에는 Builder.io를 권장합니다. 무료 요금제가 있습니다.",
  "settingsModel.emptyTitle": "모델 공급자 추가",
  "settingsModel.endpointFirst": "먼저 엔드포인트 URL을 입력하세요.",
  "settingsModel.endpointHint":
    "선택 사항입니다. LiteLLM이나 다른 OpenAI 호환 게이트웨이에 사용하세요.",
  "settingsModel.endpointUrl": "엔드포인트 URL",
  "settingsModel.keyHint":
    "{{host}}에서 만들 수 있습니다. 요금은 {{provider}}에서 직접 청구합니다.",
  "settingsModel.keyPlaceholder": "{{provider}} 키 붙여넣기",
  "settingsModel.labs": "Labs",
  "settingsModel.loadFailed": "공급자를 불러올 수 없습니다.",
  "settingsModel.lockedTip": "소유자와 관리자만 변경할 수 있습니다.",
  "settingsModel.manage": "관리",
  "settingsModel.maxIterationsDescription":
    "응답 하나가 일시 중지되기 전까지 작업할 수 있는 길이입니다.",
  "settingsModel.maxIterationsInvalid":
    "{{min}}에서 {{max}} 사이의 정수를 입력하세요.",
  "settingsModel.modelCount_other": "모델 {{count}}개",
  "settingsModel.modelOption": "{{model}} · {{provider}}",
  "settingsModel.models": "모델",
  "settingsModel.modelsHint": "선택한 모델이 모델 선택기에 표시됩니다.",
  "settingsModel.modelsHintService":
    "채팅 모델은 선택 사항입니다. 선택하지 않으면 이 키를 {{service}}에만 사용합니다.",
  "settingsModel.modelsIdle":
    "키를 붙여넣으면 사용할 수 있는 모델이 표시됩니다.",
  "settingsModel.modelsIdleOllama":
    "엔드포인트 URL을 입력하면 설치된 모델이 표시됩니다.",
  "settingsModel.modelsSaveFailed":
    "키는 저장했지만 모델 목록은 저장하지 못했습니다. {{message}}",
  "settingsModel.noChatModels": "채팅 모델 없음",
  "settingsModel.noModelsFound": "모델을 찾을 수 없습니다.",
  "settingsModel.notSet": "설정되지 않음",
  "settingsModel.nothingElse": "이 키를 사용하는 다른 항목이 없습니다.",
  "settingsModel.ollamaHint": "API 키가 필요하지 않습니다.",
  "settingsModel.orgProviders": "조직 공급자",
  "settingsModel.orgSettings": "조직 설정",
  "settingsModel.organization": "조직",
  "settingsModel.pasteFirst": "먼저 키를 붙여넣으세요.",
  "settingsModel.personal": "개인",
  "settingsModel.personalProviders": "개인 공급자",
  "settingsModel.previewFailed": "영향을 확인할 수 없습니다.",
  "settingsModel.provider": "공급자",
  "settingsModel.providerErrorHeadline":
    "{{provider}}에서 이 키를 확인할 수 없습니다",
  "settingsModel.reasonEndpoint": "엔드포인트 URL을 확인하세요.",
  "settingsModel.reasonOllamaUnreachable":
    "URL과 Ollama가 실행 중인지 확인하세요.",
  "settingsModel.reasonPrefix":
    "{{provider}} 키는 {{prefix}}(으)로 시작합니다.",
  "settingsModel.reasonRejected":
    "키 전체를 복사했는지 확인하거나 새 키를 만드세요.",
  "settingsModel.reasonTryAgain": "잠시 후 다시 시도하세요.",
  "settingsModel.reasonWrongProvider": "{{provider}} 키로 보입니다.",
  "settingsModel.reasonWrongProviderVowel": "{{provider}} 키로 보입니다.",
  "settingsModel.reconnect": "다시 연결",
  "settingsModel.rejected":
    "{{provider}}에서 {{date}}에 이 키를 거부했습니다. 키를 교체할 때까지 이 키를 사용하는 채팅이 중지됩니다.",
  "settingsModel.rejectedAskAdmin":
    "{{provider}}에서 {{date}}에 이 키를 거부했습니다. 소유자나 관리자에게 교체를 요청하세요.",
  "settingsModel.rejectedHeadline": "{{provider}}에서 이 키를 거부했습니다",
  "settingsModel.unreadable":
    "저장된 공급자 설정을 읽을 수 없습니다. 액세스를 복구하려면 교체하세요.",
  "settingsModel.unreadableAskAdmin":
    "저장된 공급자 설정을 읽을 수 없습니다. 소유자나 관리자에게 교체를 요청하세요.",
  "settingsModel.remove": "삭제",
  "settingsModel.removeProvider": "공급자 삭제",
  "settingsModel.removeTitle": "{{provider}}을(를) 삭제할까요?",
  "settingsModel.removing": "삭제하는 중",
  "settingsModel.replace": "교체",
  "settingsModel.replaceEndpoint": "엔드포인트 교체",
  "settingsModel.replaceKey": "키 교체",
  "settingsModel.restrictBody": "멤버는 조직 공급자만 사용할 수 있습니다.",
  "settingsModel.restrictConfirm": "키 제한",
  "settingsModel.restrictDescription":
    "멤버는 조직 공급자만 사용할 수 있고, 멤버가 추가한 키는 작동하지 않습니다.",
  "settingsModel.restrictLabel": "개인 API 키 제한",
  "settingsModel.restrictMemberBuilder":
    "개인 Builder.io 연결이 작동하지 않습니다.",
  "settingsModel.restrictMemberChats": "채팅은 조직 공급자로 전환됩니다.",
  "settingsModel.restrictMemberKeys_other":
    "{{providers}} 키가 작동하지 않습니다.",
  "settingsModel.restrictNewKeysBody":
    "멤버는 추가할 수 없습니다. 소유자와 관리자는 계속 추가할 수 있습니다.",
  "settingsModel.restrictNewKeysTitle": "새 개인 키",
  "settingsModel.restrictTitle": "개인 API 키를 제한할까요?",
  "settingsModel.restricted": "소유자와 관리자가 개인 API 키를 제한했습니다.",
  "settingsModel.restrictedRow":
    "개인 API 키가 제한되어 있는 동안에는 사용되지 않습니다.",
  "settingsModel.restricting": "제한하는 중",
  "settingsModel.retry": "다시 시도",
  "settingsModel.save": "저장",
  "settingsModel.savedRejected":
    "{{provider}}에서 저장된 키를 거부했습니다. 새 키를 붙여넣으세요.",
  "settingsModel.saving": "저장하는 중",
  "settingsModel.selectAll": "모두 선택",
  "settingsModel.settingLoadFailed": "이 설정을 불러올 수 없습니다.",
  "settingsModel.unreachableHeadline": "{{provider}}에 연결할 수 없습니다",
  "settingsModel.view": "보기",
  "settingsModel.whatHappens": "변경 사항",
  "settingsModel.who": "사용할 수 있는 사람",
  "settingsModel.whoHintAdmin":
    "개인 공급자는 나만 사용합니다. 조직 공급자는 {{org}}의 모든 사용자가 사용할 수 있습니다.",
  "settingsModel.whoHintMember":
    "소유자와 관리자만 조직 공급자를 추가할 수 있습니다.",
  "settingsModel.whoHintService": "서비스는 조직 키를 사용합니다.",
  "settingsSubAgents.connect": "에이전트 연결",
  "settingsSubAgents.orgApps": "{{org}} 앱",
  "settingsSubAgents.workspaceApps": "워크스페이스 앱",
  "settingsSubAgents.external": "외부 에이전트",
  "settingsSubAgents.custom": "사용자 지정 에이전트",
  "settingsSubAgents.managedByAdmins": "관리자가 관리",
  "settingsSubAgents.appsEmpty": "아직 연결된 앱이 없습니다",
  "settingsSubAgents.externalEmpty":
    "Foundry, Gemini Enterprise, Anthropic 또는 모든 A2A 에이전트를 연결하세요.",
  "settingsSubAgents.externalEmptyTitle": "아직 외부 에이전트가 없습니다",
  "settingsSubAgents.customEmpty":
    "메인 에이전트가 작업을 맡길 수 있는 전문 에이전트를 정의하세요.",
  "settingsSubAgents.customEmptyTitle": "아직 사용자 지정 에이전트가 없습니다",
  "settingsSubAgents.addAgent": "에이전트 추가",
  "settingsSubAgents.describe": "에이전트에게 설명하기",
  "settingsSubAgents.describePlaceholder":
    "레이아웃을 평가하고 UI 방향을 제안하는 디자인 에이전트",
  "settingsSubAgents.write": "직접 작성하기",
  "settingsSubAgents.name": "이름",
  "settingsSubAgents.description": "설명",
  "settingsSubAgents.instructions": "지침",
  "settingsSubAgents.loadFailed": "연결된 에이전트를 불러오지 못했습니다.",
  "settingsSubAgents.statusUnreachable": "연결할 수 없음",
  "settingsSubAgents.edit": "편집",
  "settingsSubAgents.editTitle": "{{name}} 편집",
  "settingsSubAgents.removeDescription":
    "{{org}}의 모든 사용자에 대해 에이전트가 더 이상 {{name}}에 작업을 맡기지 않습니다.",
  "settingsSubAgents.removeDescriptionSolo":
    "에이전트가 더 이상 {{name}}에 작업을 맡기지 않습니다.",
  "settingsSubAgents.directoryTitle": "에이전트 연결",
  "settingsSubAgents.anyAgent": "모든 A2A 에이전트",
  "settingsSubAgents.anyAgentHint": "에이전트 카드 URL을 붙여넣으세요.",
  "settingsSubAgents.registryLink": "Global A2A Registry 둘러보기",
  "settingsSubAgents.connectTitle": "{{name}} 연결",
  "settingsSubAgents.close": "닫기",
  "observability.insights.rawTrace": "원시 트레이스 (모든 스팬과 입력/출력)",
  "reportProblem.menuItem": "문제 신고",
  "reportProblem.title_other":
    "최근 {{count}}초 동안 앱이 한 작업을 첨부할까요?",
  "reportProblem.noEvents": "아직 기록된 내용이 없습니다.",
  "reportProblem.send": "에이전트에게 보내기",
  "reportProblem.copy": "문제 보고서 복사",
  "reportProblem.attaching": "첨부하는 중…",
  "reportProblem.notAttached": "보고서가 첨부되지 않았습니다.",
  "reportProblem.agentMessage":
    "앱에 문제가 생겼습니다. 첨부된 문제 보고서를 바탕으로 무슨 일이 있었는지 설명해 주세요.",
  "unsupportedDevice.title": "더 큰 화면에서 열어 주세요",
  "unsupportedDevice.titleDeck": "이 덱은 더 큰 화면에서 열어 주세요",
  "unsupportedDevice.titleDesign": "이 디자인은 더 큰 화면에서 열어 주세요",
  "unsupportedDevice.body":
    "{{app}}은(는) iPad, 태블릿, 데스크톱에서 사용할 수 있어요. 링크를 자신에게 보내 그곳에서 이어서 작업하세요.",
  "unsupportedDevice.email": "링크를 이메일로 보내기",
  "unsupportedDevice.share": "링크 공유",
  "unsupportedDevice.copy": "링크 복사",
  "unsupportedDevice.copyFailed": "링크를 복사하지 못했어요",
  "unsupportedDevice.copied": "링크를 복사했어요",
  "unsupportedDevice.emailSubject": "컴퓨터에서 {{app}} 열기",
  "composer.stop": "중지",
  "message.copyCode": "코드 복사",
  "message.codeCopied": "복사됨",
  "message.codeBlock": "코드 블록",
  "message.codeBlockLanguage": "{{language}} 코드",
  "message.table": "표",
  "message.runStopped": "중지됨",
  "message.responseReady": "응답 준비됨",
  "message.responseFailed": "응답 실패",
  "message.waitingForApproval": "승인 대기 중",
  "message.waitingForInput": "입력 대기 중",
  "message.workSummaryFailedCount": "{{summary}}, 실패한 시도: {{count}}",
  "message.taskStatusPending": "대기 중",
  "message.taskStatusRunning": "실행 중",
  "message.taskStatusCompleted": "완료",
  "message.taskStatusFailed": "실패",
  "message.taskStatusAwaitingInput": "입력 필요",
  "message.untitledTask": "제목 없는 작업",
  "message.connectProvider": "{{provider}} 연결",
  "message.connectionDeclined": "{{provider}} 연결 안 됨",
  "message.connectionAdminRequiredTitle":
    "{{provider}}에는 관리자가 필요합니다",
  "message.branchPositionLabel": "응답 {{index}}/{{count}}",
  "message.taskListChecked": "완료됨",
  "message.taskListUnchecked": "완료되지 않음",
  "message.threadLoadFailed": "이 채팅을 불러오지 못했습니다.",
  "common.reconnect": "다시 연결",
  "message.closeTabFailed": "이 탭을 닫지 못했습니다. 다시 시도해 주세요.",
  "message.restoreInProgress": "채팅 기록 복원이 이미 진행 중입니다.",
  "message.restoreUnavailable": "채팅 실행이 이미 진행 중입니다.",
  "message.restoreSubmissionInProgress": "채팅 전송이 이미 진행 중입니다.",
  "composer.agentSection": "에이전트",
  "composer.modelSection": "모델",
  "composer.effortSection": "추론 강도",
  "composer.modelButtonWithAgent": "{{model}}. 에이전트: {{agent}}",
  "guided.title": "생성하기 전에",
  "guided.description":
    "세부 사항을 직접 입력하려면 기타를 선택하거나 에이전트에게 맡기세요.",
  "guided.skip": "건너뛰기",
  "guided.continue": "계속",
  "guided.exploreLabel": "몇 가지 옵션 살펴보기",
  "guided.exploreDescription":
    "결정하기 전에 서로 다른 방향을 몇 가지 보여 주세요.",
  "guided.decideLabel": "에이전트에게 맡기기",
  "guided.decideDescription": "판단에 맡길 테니 계속 진행해 주세요.",
  "guided.other": "기타…",
  "guided.otherDescription": "원하는 내용을 에이전트에게 정확히 알려 주세요.",
  "guided.recommended": "추천",
  "guided.question": "질문",
  "guided.questionProgress": "{{current}}/{{total}}",
  "guided.questionProgressLabel": "{{total}}개 중 {{current}}번째",
  "guided.ownResponse": "또는 직접 답변 입력",
  "guided.next": "다음",
  "guided.send": "보내기",
  "guided.dismiss": "질문 닫기",
  "guided.chooseFiles": "파일 선택…",
  "guided.typeAnswer": "답변 입력…",
  "guided.typeCustomAnswer": "직접 답변 입력…",
  "guided.dropFiles": "여기로 파일을 끌어 오거나",
  "guided.browseFiles": "찾아보기",
  "guided.removeFile": "{{name}} 제거",
  "guided.submitMessage": "제 답변입니다. 진행해 주세요.",
  "guided.skipMessage": "질문은 건너뛰고 에이전트가 결정하게 해 주세요.",
  "agentPanel.terminalTab": "터미널 {{index}}",
  "agentPanel.mainThread": "메인",
  "agentPanel.chatTabs": "채팅",
  "agentPanel.clisLoadFailed": "CLI를 불러오지 못했습니다.",
  "agentPanel.terminalTabs": "터미널",
  "agentPanel.subAgentTabs": "하위 에이전트",
  "agentPanel.resizePanel": "에이전트 패널 크기 조정",
  "keepTabOpen.title": "이 탭을 열어 두세요.",
  "keepTabOpen.body":
    "이 작업은 브라우저에서 계속 진행됩니다. 이 탭을 닫거나 벗어나면 다시 돌아올 때까지 일시 중지됩니다.",
  "conversation.empty": "아직 메시지가 없습니다",
  "conversation.loading": "세션 불러오는 중",
  "conversation.open": "열기",
  "conversation.toolInput": "입력",
  "conversation.toolResult": "결과",
  "mcpApps.loading": "앱 불러오는 중",
  "mcpApps.resourceUnavailable": "MCP 앱 리소스를 사용할 수 없었습니다.",
  "mcpApps.openInNewTab": "새 탭에서 열기",
  "mcpApps.initFailed": "MCP 앱을 초기화하지 못했습니다.",
  "mcpApps.readOnly": "저장된 이 MCP 앱은 읽기 전용입니다.",
  "markdown.opensInNewTab": "(새 탭에서 열림)",
  "iframeEmbed.blocked": "임베드 차단됨",
  "iframeEmbed.missingSrc": "소스 없음",
  "iframeEmbed.crossOrigin": "다른 출처의 URL은 허용되지 않습니다",
  "iframeEmbed.embeddedContent": "임베드된 콘텐츠",
  "codeAgent.working": "코드 에이전트가 요청을 처리하고 있습니다…",
  "codeAgent.applied": "코드 변경 사항이 적용됨",
  "toolCells.showEarlierLines": "이전 {{count}}줄 보기",
  "toolCells.showMoreLines": "{{count}}줄 더 보기",
  "toolCells.partial": "부분",
  "toolCells.callPeer": "{{agent}} 호출",
  "toolCells.notRun": "실행되지 않음",
  "toolCells.timedOut": "시간 초과",
  "toolCells.exitCode": "종료 코드 {{code}}",
  "toolCells.copyOutput": "출력 복사",
  "toolCells.lineAdded": "추가됨",
  "toolCells.lineRemoved": "삭제됨",
  "codeRequired.requestFailed": "요청 실패({{status}})",
  "chatFirst.chats": "채팅",
  "chatFirst.noChats": "아직 채팅이 없습니다.",
  "chatFirst.newTab": "새 탭",
  "chatFirst.agentNavigation": "에이전트 탐색",
  "chatFirst.primaryNavigation": "기본 탐색",
  "chatFirst.newChat": "새 채팅",
  "chatFirst.search": "검색",
  "chatFirst.workspaceApps": "앱",
  "chatFirst.allApps": "모든 앱",
  "chatFirst.integrations": "연동",
  "chatFirst.scheduled": "예약됨",
  "chatFirst.createWorkspaceApp": "앱 만들기",
  "chatFirst.openApp": "{{name}} 열기",
  "chatFirst.appLabel": "{{name}} 앱",
  "chatFirst.appsLoadError": "앱을 불러오지 못했습니다",
  "chatFirst.noWorkspaceApps": "아직 앱이 없습니다",
  "chatFirst.createApp": "앱 만들기",
  "chatFirst.retry": "다시 시도",
  "chatFirst.dismiss": "닫기",
  "chatFirst.unpinApp": "이 앱 고정 해제",
  "chatFirst.pinApp": "이 앱 고정",
  "chatFirst.reloadApp": "앱 새로고침",
  "chatFirst.removePinned": "고정된 앱에서 제거",
  "chatFirst.pinTop": "앱을 맨 위에 고정",
  "chatFirst.moveUp": "위로 이동",
  "chatFirst.moveDown": "아래로 이동",
  "chatFirst.removeApp": "워크스페이스에서 앱 제거",
  "chatFirst.showMore": "더 보기",
  "chatFirst.showLess": "간단히 보기",
  "chatFirst.showMoreCount": "{{count}}개 더 보기",
  "chatFirst.appOrderUnavailable": "이 기기에 앱 순서를 저장하지 못했습니다.",
  "chatFirst.openSideSurfaces": "측면 패널 열기",
  "chatFirst.sideSurfaces": "측면 패널",
  "chatFirst.resizeSideSurface": "측면 패널 크기 조정",
  "chatFirst.closeTab": "{{name}} 닫기",
  "chatFirst.close": "닫기",
  "chatFirst.closeOthers": "다른 탭 닫기",
  "chatFirst.closeToRight": "오른쪽 탭 닫기",
  "chatFirst.closeAll": "모두 닫기",
  "chatFirst.deferred": "보류됨",
  "chatFirst.openActivity": "활동 열기",
  "chatFirst.unavailable": "이 패널은 여기에서 사용할 수 없습니다.",
  "chatFirst.browserBack": "뒤로",
  "chatFirst.browserForward": "앞으로",
  "chatFirst.browserReload": "페이지 새로고침",
  "chatFirst.browserAddress": "브라우저 주소",
  "chatFirst.browserOpenExternal": "외부 브라우저에서 열기",
  "chatFirst.browserClose": "브라우저 닫기",
  "chatFirst.browserPage": "브라우저 페이지",
  "chatFirst.browserInvalidUrl": "이동하려면 전체 http(s) URL을 입력하세요.",
  "chatFirst.browserPreviewStarting": "미리보기 시작 중…",
  "chatFirst.browserPreviewError": "미리보기를 사용할 수 없음",
  "chatFirst.appUnavailable":
    "이 워크스페이스 앱은 더 이상 사용할 수 없습니다.",
  "chatFirst.appLoadError": "이 앱을 불러오지 못했습니다",
  "chatFirst.appLoading": "앱 불러오는 중",
  "chatFirst.agentActivityEyebrow": "워크스페이스",
  "chatFirst.agentActivityTitle": "에이전트 활동",
  "chatFirst.agentActivityDescription":
    "실행을 확인하고 이 채팅 옆에 두 번째 세션을 엽니다.",
  "chatFirst.refreshAgentActivity": "에이전트 활동 새로고침",
  "chatFirst.noAgentSessions": "아직 에이전트 세션이 없습니다",
  "chatFirst.startAgentSession": "에이전트 실행을 시작하면 여기에 표시됩니다.",
  "chatFirst.watchSession": "보기",
  "chatFirst.copySessionId": "세션 ID 복사",
  "chatFirst.copySessionIdFor": "{{name}}의 세션 ID 복사",
  "chatFirst.sessionIdCopied": "세션 ID 복사됨",
  "chatFirst.sessionIdShort": "ID",
  "chatFirst.copied": "복사됨",
  "chatFirst.agentActivityStatusQueued": "대기열에 있음",
  "chatFirst.agentActivityStatusRunning": "실행 중",
  "chatFirst.agentActivityStatusPaused": "일시 중지됨",
  "chatFirst.agentActivityStatusNeedsApproval": "승인 필요",
  "chatFirst.agentActivityStatusCompleted": "완료됨",
  "chatFirst.agentActivityStatusErrored": "확인 필요",
  "chatFirst.agentActivityStatusRecent": "최근",
  "chatFirst.agentActivityStatusUnknown": "알 수 없음",
  "chatFirst.watchingSession": "{{name}} 보는 중",
  "chatFirst.session": "세션",
  "chatFirst.stopWatchingSession": "세션 보기 중지",
  "chatFirst.stopWatching": "보기 중지",
  "chatFirst.watchedSession": "보고 있는 세션",
  "chatFirst.agentsTitle": "하위 에이전트",
  "guided.submitProgress": "{{label}} ({{answered}}/{{total}})",
  "approval.answerPending": "답변 필요",
  "feedback.label": "피드백",
  "feedback.goodResponse": "좋은 응답",
  "feedback.badResponse": "좋지 않은 응답",
  "feedback.note": "메모 추가(선택 사항)",
  "message.moreActions": "추가 작업",
  "message.fewerActions": "작업 줄이기",
  "activity.showMore": "{{count}}개 더 보기",
  "message.editing": "메시지 편집 중",
  "message.editingHint": "보내면 이 메시지부터 채팅이 분기됩니다.",
  "history.refreshFailed": "채팅을 새로 고칠 수 없습니다",
  "message.forkFromHere": "여기서 분기",
  "feedback.rate": "응답 평가",
  "composer.suggestedActions": "추천 작업",
  "message.runDetails": "실행 세부 정보",
  "message.creditsUsed": "사용한 크레딧",
  "message.cost": "비용",
  "message.toolCalls": "도구 호출",
  "message.modelUsed": "사용한 모델",
  "message.detailUnavailable": "사용할 수 없음",
  "message.notRecorded": "기록되지 않음",
  "message.incomplete": "불완전",
  "message.estimatedAmount": "{{amount}} 추정",
  "message.mixedAmount": "{{amount}} 보고 및 추정",
  "composer.newChatPlaceholder": "무엇이든 물어보세요",
  "composer.replyPlaceholder": "답장…",
  "mentions.noCommands": "명령 없음",
  "mentions.noMatches": "일치하는 항목 없음",
  "queue.dragToReorder": "드래그하여 순서 변경",
  "queue.attachedImage": "첨부 이미지",
  "queue.moveUp": "위로 이동",
  "queue.moveDown": "아래로 이동",
  "queue.movedToPosition": "{{count}}개 중 {{position}}번째로 이동했습니다",
  "queue.reorderFailed": "대기열 순서를 변경하지 못했습니다. 다시 시도하세요.",
  "composer.effort": "추론 강도",
  "composer.moreModels": "모델 더 보기",
  "composer.modelCost": "비용",
  "composer.modelReasoning": "추론",
  "composer.modelSpeed": "속도",
  "composer.modelRatingAria": "{{label}} 5점 중 {{value}}점",
  "composer.contextWindow": "컨텍스트 창",
  "composer.tokenCount": "토큰 {{count}}개",
  "composer.billingBuilderCredits": "Builder 크레딧 사용",
  "composer.billingProviderKey": "{{provider}} 키로 청구됨",
  "composer.billingSubscription": "{{plan}} 요금제 사용",
  "composer.modelDescription.auto": "기본 모델 사용",
  "composer.modelDescription.claude-opus-5-5":
    "복잡한 작업에 가장 뛰어난 Claude 모델",
  "composer.modelDescription.gpt-6-2-sol": "복잡한 추론에 가장 뛰어난 GPT 모델",
  "composer.modelDescription.gemini-4-carbon":
    "복잡한 작업에 가장 뛰어난 Gemini 모델",
  "composer.modelDescription.claude-sonnet-5-5":
    "일상 작업에 맞게 속도와 성능의 균형을 갖춘 모델",
  "composer.modelDescription.gpt-5-6-terra":
    "비용과 성능의 균형을 갖춘 중급 GPT 모델",
  "composer.modelDescription.claude-haiku-5-5":
    "빠른 작업에 가장 빠른 Claude 모델",
  "composer.modelDescription.gpt-6-luna":
    "일상 작업을 위한 빠르고 저렴한 GPT 모델",
  "composer.modelDescription.gemini-4-hydrogen":
    "일상 작업을 위한 빠른 Gemini 모델",
  "composer.modelDescription.gpt-5-4-mini": "소형 저비용 GPT 모델",
  "composer.modelDescription.gpt-5-1-codex-mini":
    "코딩에 맞게 조정된 소형 GPT 모델",
  "composer.modelDescription.gemini-3-5-flash-lite":
    "단순하고 대량인 작업을 위한 최저 비용 Gemini 모델",
  "composer.modelDescription.grok-code-fast": "xAI의 빠른 코딩 모델",
  "composer.modelDescription.qwen3-coder": "Qwen의 오픈 웨이트 코딩 모델",
  "contextRing.usedLabel": "컨텍스트 {{percent}}% 사용됨",
  "contextRing.untilAutoCompact": "자동 압축까지 {{tokens}}",
  "contextRing.compactNow": "지금 압축",
  "contextRing.system": "시스템",
  "contextRing.nothingToCompact": "이 스레드는 이미 모두 압축되었습니다.",
  "contextRing.compacted": "압축했습니다. 다음 메시지부터 적용됩니다.",
  "contextRing.compactFailed": "이 스레드를 압축하지 못했습니다.",
  "workSteps.showMoreOne": "단계 1개 더 보기",
  "workSteps.showMoreOther": "단계 {{count}}개 더 보기",
  "workSteps.moreGroups": "+{{count}}개 더",
  "workSteps.moreObjects": "+{{count}}",
  "workSteps.searchedOne": "쿼리 1개 검색함",
  "workSteps.searchedOther": "쿼리 {{count}}개 검색함",
  "workSteps.readPagesOne": "페이지 1개 읽음",
  "workSteps.readPagesOther": "페이지 {{count}}개 읽음",
  "workSteps.fetchedOne": "URL 1개 가져옴",
  "workSteps.fetchedOther": "URL {{count}}개 가져옴",
  "workSteps.sourcesOne": "소스 1개 사용",
  "workSteps.sourcesOther": "소스 {{count}}개 사용",
  "workSteps.frameworkFrames": "프레임워크 프레임 {{count}}개",
  "workSteps.copyStackTrace": "스택 추적 복사",
  "workSteps.readFilesOne": "파일 1개 읽음",
  "workSteps.readFilesOther": "파일 {{count}}개 읽음",
  "workSteps.editedOne": "파일 1개 편집함",
  "workSteps.editedOther": "파일 {{count}}개 편집함",
  "workSteps.ranCommandsOne": "명령 1개 실행함",
  "workSteps.ranCommandsOther": "명령 {{count}}개 실행함",
  "workSteps.ranActionsOne": "작업 1개 실행함",
  "workSteps.ranActionsOther": "작업 {{count}}개 실행함",
  "workSteps.usedTool": "{{tool}} 사용함",
  "workSteps.failedCount": "{{count}}개 실패",
  "workSteps.searching": "검색 중",
  "workSteps.readingPages": "페이지 읽는 중",
  "workSteps.fetching": "URL 가져오는 중",
  "workSteps.readingFiles": "파일 읽는 중",
  "workSteps.editing": "파일 편집 중",
  "workSteps.runningCommands": "명령 실행 중",
  "workSteps.runningActions": "작업 실행 중",
  "workSteps.sourcesUsed": "사용: {{sources}}",
  "workSteps.sourcesSeparator": ", ",
  "workSteps.sourcesDocumentsOne": "페이지 1개",
  "workSteps.sourcesDocumentsOther": "페이지 {{count}}개",
  "workSteps.sourcesWebOne": "웹 페이지 1개",
  "workSteps.sourcesWebOther": "웹 페이지 {{count}}개",
  "workSteps.sourcesFilesOne": "파일 1개",
  "workSteps.sourcesFilesOther": "파일 {{count}}개",
  "workSteps.sourcesSearchesOne": "검색 1회",
  "workSteps.sourcesSearchesOther": "검색 {{count}}회",
  "workSteps.sourceRead": "읽음",
  "workSteps.sourceOpened": "열람",
  "workSteps.sourceSearched": "검색함",
  "workSteps.sourceFailedRead": "{{name}}을(를) 읽지 못했습니다",
  "workSteps.sourceFailedOpen": "{{name}}을(를) 열지 못했습니다",
  "workSteps.sourceFailedSearch": "{{name}} 검색에 실패했습니다",
  "workSteps.sourceFailedPage": "페이지를 읽지 못했습니다",
  "workSteps.sourceFailedFile": "파일을 읽지 못했습니다",
  "workSteps.sourceFailedWeb": "웹 페이지를 열지 못했습니다",
  "workSteps.sourceFailedSearchAny": "검색하지 못했습니다",
  "composer.effortDefaultBadge": "추천",
  "queue.itemBusy": "이 메시지는 이 답변 후에 전송됩니다.",
  "queue.itemBlocked": "이 메시지를 보낼 수 없습니다. 삭제한 후 다시 보내세요.",
  "queue.orderStale": "대기열이 변경되었습니다. 다시 시도하세요.",
  "tabs.moreTabs": "{{count}}개 더",
  "tabs.openChats": "열린 채팅",
  "queue.stopAndSend": "중지하고 보내기",
  "queue.stopAndSendHint": "현재 응답을 중지한 다음 이 메시지를 보냅니다",
  "queue.sending": "보내는 중…",
  "queue.sendsAfterReply": "이 답변 후에 전송",
  "commands.planNext": "다음 메시지 계획하기",
  "composer.removePlan": "계획 제거",
  "contextRing.title": "컨텍스트 창",
  "contextRing.usage": "{{used}} / {{window}} ({{percent}}%)",
  "contextRing.breakdown": "내역",
  "contextRing.freeSpace": "남은 공간",
  "history.unread": "읽지 않음",
  "documentTitle.running": "작업 중 · {{title}}",
  "documentTitle.replyReady": "답변 준비됨 · {{title}}",
  "voice.dictation.recording": "받아쓰는 중",
  "voice.dictation.errors.permissionsPolicy":
    "이 앱이 브라우저 권한 정책으로 마이크 접근을 차단하고 있습니다. 앱을 새로고침하거나 브라우저 탭에서 직접 여세요.",
  "voice.dictation.errors.microphoneBlocked":
    "마이크 접근이 차단되었습니다. 주소 표시줄의 사이트 설정 아이콘을 클릭해 이 앱의 마이크를 허용으로 설정한 다음 다시 시도하세요.",
  "voice.dictation.errors.microphoneBlockedBySystem":
    "컴퓨터에서 이 브라우저의 마이크 접근을 차단하고 있습니다. 시스템 개인정보 보호 설정에서 허용한 다음 다시 시도하세요.",
  "voice.dictation.errors.noMicrophone":
    "마이크를 찾을 수 없습니다. 마이크를 연결하거나 다른 입력을 선택한 다음 다시 시도하세요.",
  "voice.dictation.errors.microphoneBusy":
    "다른 앱에서 마이크를 사용 중입니다. 다른 앱을 닫거나 다른 입력을 선택한 다음 다시 시도하세요.",
  "voice.dictation.errors.startFailed":
    "받아쓰기를 시작할 수 없습니다. 다시 시도하세요.",
  "voice.dictation.errors.speechServiceUnreachable":
    "음성 인식이 서비스에 연결하지 못했습니다. 연결을 확인하거나 설정의 음성 전사에서 다른 소스를 선택하세요.",
  "voice.dictation.errors.noAudioCaptured":
    "오디오를 캡처하기 전에 받아쓰기가 중지되었습니다. 다른 앱이나 탭에서 마이크를 사용 중일 수 있습니다. 해당 앱이나 탭을 닫거나 설정의 음성 전사에서 다른 소스를 선택하세요.",
  "voice.dictation.errors.speechRecognitionFailed": "음성 인식 실패: {{error}}",
  "voice.dictation.errors.recordingUnsupported":
    "브라우저가 오디오 녹음을 지원하지 않습니다. 설정의 음성 전사에서 브라우저 옵션을 선택하세요.",
  "voice.dictation.errors.transcriptionFailedStatus":
    "전사에 실패했습니다({{status}}). 다시 시도하세요.",
  "voice.dictation.errors.transcriptionFailed":
    "전사에 실패했습니다. 설정의 음성 전사에서 제공업체를 확인하세요.",
  "voice.dictation.errors.speechRecognitionUnsupported":
    "브라우저가 음성 인식을 지원하지 않습니다. Whisper 전사를 사용하려면 설정에서 OpenAI API 키를 추가하세요.",
  "voice.dictation.errors.googleRealtimeStartFailed":
    "Google 실시간 전사를 시작할 수 없습니다({{status}}).",
  "voice.dictation.errors.googleRealtimeUploadFailed":
    "실시간 오디오 업로드에 실패했습니다.",
  "voice.dictation.errors.googleRealtimeFailed":
    "Google 실시간 전사에 실패했습니다.",
  "voice.dictation.errors.googleRealtimeConnectionFailed":
    "Google 실시간 전사의 연결이 끊어졌습니다.",
  "voice.dictation.errors.googleRealtimeStreamFailed":
    "실시간 스트림을 시작할 수 없습니다.",
  "voice.dictation.errors.googleRealtimeRecordingUnsupported":
    "브라우저가 오디오 녹음을 지원하지 않아 Google 실시간 전사를 시작할 수 없습니다.",
  "voiceMode.endVoiceChat": "음성 채팅 종료",
  "voiceMode.placeholder": "듣는 중…",
  "voiceMode.muteMicrophone": "마이크 음소거",
  "voiceMode.unmuteMicrophone": "마이크 음소거 해제",
  "voiceMode.muteSpeaker": "스피커 음소거",
  "voiceMode.unmuteSpeaker": "스피커 음소거 해제",
  "settingsShell.account.voiceChat": "음성 채팅",
  "settingsShell.account.voiceChatLoadError":
    "음성 채팅 설정을 불러올 수 없습니다.",
  "settingsShell.account.voiceChatSaveError":
    "음성 채팅 설정을 저장할 수 없습니다.",
  "voice.dictation.cancelTranscription": "받아쓰기 취소",
  "common.noData": "데이터 없음",
  "common.rowsPerPage": "페이지당 행:",
  "dashboardMode.columnResizePersonal":
    "드래그하면 나에게만 크기가 바뀝니다. 더블클릭하면 초기화됩니다.",
  "dashboardMode.columnResizeShared": "드래그하면 모두에게 크기가 바뀝니다",
  "sessions.watchReplay": "리플레이 보기",
  "sqlDashboard.calloutSeverityCritical": "심각",
  "sqlDashboard.calloutSeverityInfo": "정보",
  "sqlDashboard.calloutSeverityWarning": "경고",
  "sqlDashboard.chartPointLimitFirst":
    "{{total}}개 중 처음 {{shown}}개 포인트 표시 중",
  "sqlDashboard.chartPointLimitLast":
    "{{total}}개 중 마지막 {{shown}}개 포인트 표시 중",
  "sqlDashboard.chartPointLimitNewest":
    "{{total}}개 중 최신 {{shown}}개 포인트 표시 중",
  "sqlDashboard.waterfallTotal": "합계",
  "sqlDashboard.subtotalLabel": "합계",
  "sqlDashboard.waterfallSubtotal": "소계",
  "sqlDashboard.waterfallIncrease": "증가",
  "sqlDashboard.waterfallDecrease": "감소",
  "sqlDashboard.rowsNotDrawnNonNumericPoint":
    "그려지지 않은 행(x 또는 y가 숫자가 아님): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonPositiveValue":
    "그려지지 않은 행(값이 없거나 0 또는 음수): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnSelfLink":
    "그려지지 않은 행(같은 노드로 연결): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnCycleLink":
    "그려지지 않은 행(순환이 생김): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonNumericValue":
    "그려지지 않은 행(값이 숫자가 아님): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnMissingEndpoint":
    "그려지지 않은 행(소스 및 대상 열 없음): {{formattedCount}}",
  "sqlDashboard.collapseDescription": "설명 접기",
  "sqlDashboard.columnConditionalFormat": "값에 따라 색상 지정",
  "sqlDashboard.columnConditionalFormatOff": "끄기",
  "sqlDashboard.columnConditionalFormatHigherBetter": "높을수록 좋음",
  "sqlDashboard.columnConditionalFormatLowerBetter": "낮을수록 좋음",
  "sqlDashboard.columnConditionalFormatRules": "사용자 지정 규칙",
  "sqlDashboard.columnFormat": "형식",
  "sqlDashboard.columnFormatCurrency": "통화",
  "sqlDashboard.columnFormatDate": "날짜",
  "sqlDashboard.columnFormatDuration": "소요 시간(초)",
  "sqlDashboard.columnFormatNumber": "숫자",
  "sqlDashboard.columnFormatPercent": "백분율",
  "sqlDashboard.columnFormatText": "일반 텍스트",
  "sqlDashboard.columnHide": "열 숨기기",
  "sqlDashboard.columnName": "열 이름",
  "sqlDashboard.columnRename": "열 이름 바꾸기",
  "sqlDashboard.columnResize": "열 크기 조절",
  "sqlDashboard.columnShow": '"{{name}}" 표시',
  "sqlDashboard.columnShowHidden": "숨긴 열 표시",
  "sqlDashboard.drilldownChartPoints": "차트 데이터 포인트",
  "sqlDashboard.metricShowRows": "이 숫자의 데이터 보기",
  "sqlDashboard.drilldownNextPage": "차트 데이터 포인트 다음 페이지",
  "sqlDashboard.drilldownPageRange":
    "총 {{total}}개 중 {{start}}–{{end}}개 표시",
  "sqlDashboard.drilldownPreviousPage": "차트 데이터 포인트 이전 페이지",
  "sqlDashboard.expandDescription": "설명 펼치기",
  "sqlDashboard.filterSeries": "Filter",
  "sqlDashboard.funnelCompleted": "완료",
  "sqlDashboard.funnelLeft": "앱을 떠남",
  "sqlDashboard.funnelLeftHere": "여기서 앱을 떠남",
  "sqlDashboard.funnelMovedOn": "둘 다 하지 않고 넘어감",
  "sqlDashboard.funnelOptional": "선택 사항",
  "sqlDashboard.funnelShown": "{{count}}명에게 표시",
  "sqlDashboard.funnelShownLabel": "표시됨",
  "sqlDashboard.funnelSkipped": "건너뜀",
  "sqlDashboard.hide": "Hide",
  "sqlDashboard.metricComparisonBetter": "{{comparison}}(개선)",
  "sqlDashboard.metricComparisonDown":
    "{{period}} {{previous}} 대비 {{change}} 감소",
  "sqlDashboard.metricComparisonFlat": "{{period}} {{previous}} 대비 변화 없음",
  "sqlDashboard.metricComparisonNoChange": "변화 없음",
  "sqlDashboard.metricComparisonPoints": "{{value}}%p",
  "sqlDashboard.metricComparisonPreviousPeriod": "이전 기간",
  "sqlDashboard.metricComparisonUp":
    "{{period}} {{previous}} 대비 {{change}} 증가",
  "sqlDashboard.metricComparisonVs": "{{period}} 대비",
  "sqlDashboard.metricComparisonWorse": "{{comparison}}(악화)",
  "sqlDashboard.multiColumnSortHelp":
    "클릭하여 정렬합니다. Shift 키를 누른 채 클릭하면 다른 정렬을 추가합니다.",
  "sqlDashboard.noXValue": "값 없음",
  "filters.filter": "필터",
  "filters.toolbar": "필터 도구",
  "filters.clear": "지우기",
  "filters.done": "완료",
  "filters.back": "뒤로",
  "filters.apply": "적용",
  "filters.copyLink": "링크 복사",
  "filters.linkCopied": "링크를 복사했습니다",
  "filters.copyFailed": "링크를 복사하지 못했습니다",
  "filters.activeRules": "사용 중인 규칙: {{number}}",
  "filters.matchSentence": "다음 규칙 중 {{mode}}에 맞는 {{items}} 표시",
  "filters.modeAll": "모두",
  "filters.modeAny": "하나 이상",
  "filters.and": "그리고",
  "filters.or": "또는",
  "filters.modeAllDescription": "모든 규칙이 맞아야 함 (AND)",
  "filters.modeAnyDescription": "규칙 하나만 맞으면 됨 (OR)",
  "filters.switchMode": "규칙 결합 방식 변경",
  "filters.groupSentence": "다음 규칙 중 {{mode}}에 맞음:",
  "filters.addRule": "규칙 추가",
  "filters.addGroup": "그룹 추가",
  "filters.removeRule": "규칙 삭제",
  "filters.removeGroup": "그룹 삭제",
  "filters.removeChip": "{{label}} 삭제",
  "filters.groupChip": "({{rules}})",
  "filters.noRules": "아직 규칙이 없습니다. 규칙을 추가해 목록을 좁혀 보세요.",
  "filters.fieldValue": "{{field}}: {{value}}",
  "filters.quoted": "‘{{value}}’",
  "filters.chipNot": "{{value}} 아님",
  "filters.chipOperator": "{{operator}}: {{value}}",
  "filters.chooseValue": "값 선택",
  "filters.pickField": "필드 선택",
  "filters.searchFieldsAndValues": "필드와 값 검색…",
  "filters.search": "검색…",
  "filters.fields": "필드",
  "filters.values": "값",
  "filters.noFieldMatch": "‘{{query}}’와 일치하는 항목이 없습니다.",
  "filters.noValueMatch":
    "‘{{query}}’라는 값이 없습니다. 필터는 이미 있는 값만 사용합니다.",
  "filters.noValueMatchNoun":
    "‘{{query}}’라는 {{noun}}이(가) 없습니다. 필터는 이미 있는 {{nouns}}만 사용합니다.",
  "filters.noOptions": "아직 선택할 항목이 없습니다.",
  "filters.nobody": "없음",
  "filters.yes": "예",
  "filters.no": "아니요",
  "filters.typeValue": "값 입력",
  "filters.enterNumber": "숫자 입력",
  "filters.exactDate": "정확한 날짜",
  "filters.relativeRange": "상대 기간",
  "filters.startDate": "시작 날짜",
  "filters.endDate": "종료 날짜",
  "filters.dateBetween": "{{start}} – {{end}}",
  "filters.dateTimeFormat": "YYYY-MM-DD 또는 YYYY-MM-DD HH:MM",
  "filters.op.is": "일치",
  "filters.op.isNot": "일치하지 않음",
  "filters.op.isAnyOf": "다음 중 하나",
  "filters.op.isNoneOf": "다음 중 어느 것도 아님",
  "filters.op.isEmpty": "비어 있음",
  "filters.op.isNotEmpty": "비어 있지 않음",
  "filters.op.hasAnyOf": "다음 중 하나 포함",
  "filters.op.hasNoneOf": "다음 중 어느 것도 포함하지 않음",
  "filters.op.hasNone": "없음",
  "filters.op.hasSome": "있음",
  "filters.op.contains": "포함",
  "filters.op.doesNotContain": "포함하지 않음",
  "filters.op.startsWith": "다음으로 시작",
  "filters.op.endsWith": "다음으로 끝남",
  "filters.op.isOn": "해당 날짜",
  "filters.op.isNotOn": "해당 날짜 아님",
  "filters.op.isBefore": "이전",
  "filters.op.isAfter": "이후",
  "filters.op.isOnOrBefore": "해당 날짜 또는 이전",
  "filters.op.isOnOrAfter": "해당 날짜 또는 이후",
  "filters.op.isWithin": "기간 내",
  "filters.op.isBetween": "사이",
  "filters.op.isMoreThan": "초과",
  "filters.op.isLessThan": "미만",
  "filters.op.isAtLeast": "이상",
  "filters.op.isAtMost": "이하",
  "filters.date.today": "오늘",
  "filters.date.yesterday": "어제",
  "filters.date.tomorrow": "내일",
  "filters.date.this.day": "오늘",
  "filters.date.this.week": "이번 주",
  "filters.date.this.month": "이번 달",
  "filters.date.this.year": "올해",
  "filters.date.past": "지난 {{duration}}",
  "filters.date.next": "다음 {{duration}}",
  "filters.date.direction.past": "지난",
  "filters.date.direction.next": "다음",
  "filters.views.notSaved": "저장 안 됨",
  "filters.views.save": "저장",
  "filters.views.saveForMe": "나만 보기로 저장",
  "filters.views.saveForEveryone": "모두에게 저장",
  "filters.views.onlyYou": "이 보기는 나만 볼 수 있습니다.",
  "filters.views.everyoneSees": "워크스페이스의 모든 사람이 이 보기를 봅니다.",
  "filters.views.update": "업데이트",
  "filters.views.updateNamed": "‘{{name}}’ 업데이트",
  "filters.views.shareWithEveryone": "모두와 공유",
  "filters.views.rename": "이름 바꾸기",
  "filters.views.delete": "삭제",
  "filters.views.deleteConfirm":
    "‘{{name}}’을(를) 삭제할까요? 되돌릴 수 없습니다.",
  "filters.views.cancel": "취소",
  "filters.views.name": "이름",
  "filters.views.nameTaken": "‘{{name}}’이라는 보기가 이미 있습니다.",
  "filters.views.nameRequired": "보기 이름을 입력하세요.",
  "filters.views.byAuthor": "작성자: {{name}}",
  "filters.views.yours": "내 보기",
  "filters.views.team": "모두와 공유됨",
  "filters.views.menu": "{{name}} 옵션",
  "filters.menu.title": "필터",
  "filters.menu.where": "조건",
  "filters.menu.either": "다음 중 하나",
  "filters.menu.both": "둘 다",
  "filters.menu.allOf": "모두",
  "filters.menu.wholeGroup": "그룹 전체에",
  "filters.menu.everyLine": "모든 줄에",
  "filters.menu.joinLabel": "{{line}} 앞의 “{{word}}”. 변경",
  "filters.menu.theGroup": "그룹",
  "filters.menu.nowWord": "이제 “{{word}}”",
  "filters.menu.nowWordWhole": "이제 {{scope}} “{{word}}”",
  "filters.menu.boxEither": "그룹: 하나만 맞으면 됨",
  "filters.menu.boxAll": "그룹: 모든 줄이 맞아야 함",
  "filters.menu.addFilter": "필터 추가",
  "filters.menu.addGroup": "그룹 추가",
  "filters.menu.addToGroup": "그룹에 추가",
  "filters.menu.already": "{{field}}은(는) 이미 필터입니다",
  "filters.menu.closeLine": "이 필터 닫기",
  "filters.menu.removeLine": "필터 제거: {{line}}",
  "filters.menu.removed": "{{line}} 제거됨",
  "filters.menu.cleared": "필터를 지웠습니다",
  "filters.menu.moreFor": "{{line}} 더 보기",
  "filters.menu.moreForGroup": "이 그룹 더 보기",
  "filters.menu.turnIntoGroup": "그룹으로 만들기",
  "filters.menu.groupWith": "{{line}}과(와) 묶을 항목",
  "filters.menu.takeOut": "그룹에서 빼기",
  "filters.menu.takenOut": "그룹에서 뺐습니다",
  "filters.menu.ungroup": "그룹 해제",
  "filters.menu.ungrouped": "그룹 해제됨",
  "filters.menu.removeGroup": "그룹 제거",
  "filters.menu.duplicated": "복제됨",
  "filters.menu.dragHandle": "{{line}} 끌기",
  "filters.menu.dragStart": "{{line}} 집음",
  "filters.menu.dragOver": "{{line}}: {{place}}",
  "filters.menu.dragBefore": "{{line}} 앞",
  "filters.menu.dragEndOfList": "맨 끝",
  "filters.menu.dragEndOfGroup": "그룹의 맨 끝",
  "filters.menu.dragEnd": "{{line}} 놓음",
  "filters.menu.dragCancel": "{{line}} 제자리로 돌림",
  "filters.menu.cantMoveThere":
    "그룹은 최대 두 단계까지만 가능하므로 그곳으로 옮길 수 없습니다",
  "filters.menu.clear": "필터 지우기",
  "filters.menu.remove": "제거",
  "filters.menu.duplicate": "복제",
  "filters.menu.none": "필터가 없습니다.",
  "settingsShell.appGroup.connectToYourAgent": "에이전트에 연결",
  "settingsShell.appGroup.connectToYourAgentDescription":
    "Claude, ChatGPT, Codex, Cursor 또는 CLI 에이전트에서 이 앱을 열고 제어할 수 있는 원클릭 프롬프트를 표시합니다.",
  "settingsShell.appGroup.googleBrokerRevoke": "취소",
  "settingsShell.appGroup.googleBrokerAccount": "Google 계정 선택",
  "settingsShell.appGroup.googleBrokerAllow": "ID 목록 조회 허용",
  "settingsShell.appGroup.googleBroker": "앱 간 Google 액세스",
  "settingsShell.appGroup.googleBrokerDescription":
    "승인된 앱이 Dispatch를 통해 Google 서비스를 사용하도록 허용합니다.",
  "settingsShell.appGroup.googleSuiteConnect": "Google 한 번만 연결",
  "settingsShell.appGroup.googleSuiteConnectDescription":
    "Gmail 또는 캘린더를 연결하면 두 권한을 함께 요청하므로 같은 Google 계정을 다시 로그인하지 않고 Mail과 캘린더에서 사용할 수 있습니다.",
  "googleServices.ready": "준비됨",
  "googleServices.allow": "허용",
  "googleServices.reconnect": "다시 연결",
  "googleServices.retry": "다시 시도",
  "googleServices.loadFailed": "Google 액세스를 확인하지 못했습니다.",
  "connectAgent.pillLabel": "모든 에이전트 연결",
  "connectAgent.copiedLabel": "프롬프트 복사됨",
  "connectAgent.copyFailed": "프롬프트를 복사할 수 없습니다",
  "connectAgent.menuItem": "에이전트에 연결",
  "connectAgent.copiedToast":
    "프롬프트가 복사되었습니다 — Claude, ChatGPT, Codex 또는 에이전트에 붙여 넣으세요",
  "connectAgent.pillAriaLabel": "이 앱을 에이전트에 연결하는 프롬프트 복사",
  "approvalsTab.askBeforeRowChanges": "에이전트가 행을 변경하기 전에 확인",
  "approvalsTab.askBeforeRowChangesDescription":
    "에이전트가 컬렉션의 행을 변경하기 전에 먼저 확인합니다.",
  "approvalsTab.askBeforeRowChangesOverridden":
    "'승인 없음'이 켜져 있어 에이전트가 확인하지 않습니다.",
  "notifications.title": "알림",
  "notifications.markAllRead": "모두 읽음으로 표시",
  "notifications.empty": "아직 알림이 없습니다.",
  "notifications.browserPrompt": "새 알림을 시스템 팝업으로 받습니다.",
  "notifications.enableBrowser": "사용",
  "notifications.dismiss": "알림 닫기",
  "notifications.unread_one": "읽지 않음 {{count}}개",
  "notifications.unread_other": "읽지 않음 {{count}}개",
  "notifications.severity.info": "정보",
  "notifications.severity.warning": "경고",
  "notifications.severity.critical": "심각",
};

export default messages;
