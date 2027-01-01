import type { ToolkitAgentChatTranslation } from "../types.js";

const messages: ToolkitAgentChatTranslation = {
  "settingsOrg.inviteAdminExplanation":
    "Nur Administratoren können andere einladen. Bitte deinen Administrator um Hilfe beim Einladen oder darum, dich ebenfalls zum Administrator zu machen.",
  "settingsOrg.onlyAdminsCanInvite": "Nur Admins können Mitglieder einladen",
  "settingsOrg.invitationPolicyInvalid":
    "Die gespeicherte Einladungseinstellung ist ungültig, daher können nur Admins einladen. Wähle eine Einstellung, um sie zu reparieren.",
  "settingsApiKeys.approvedOrigins": "Genehmigte Ursprünge",
  "settingsApiKeys.originsHint":
    "Ein exakter HTTPS-Ursprung pro Zeile. Leer sperrt die Weitergabe. Lokales HTTP ist erlaubt.",
  "settingsApiKeys.invalidOrigins":
    "Exakte HTTPS-Ursprünge eingeben, einen pro Zeile.",
  "settingsApiKeys.editOrigins": "Ursprünge bearbeiten",
  "settingsApiKeys.originsSaved": "Ursprünge gespeichert",
  "settingsApiKeys.originsCount_one": "{{count}} genehmigter Ursprung",
  "settingsApiKeys.originsCount_other": "{{count}} genehmigte Ursprünge",
  "settingsApiKeys.noApprovedOrigins": "Keine genehmigten Ursprünge",
  "extensions.cancel": "Abbrechen",
  "extensions.context": "Kontext",
  "extensions.confirmAgentMessage":
    "Nachricht der Erweiterung an den Agenten senden?",
  "extensions.sendToAgent": "An Agenten senden",
  "auth.logOutFailed": "Abmelden fehlgeschlagen",
  "block.renderUnavailable": "Dieser Block ist vorübergehend nicht verfügbar.",
  "block.loading": "Block wird geladen.",
  "composer.contextUrlLabel": "URL-Adresse",
  "composer.contextInvalidUrl": "Gib eine gültige HTTP- oder HTTPS-URL ein.",
  "composer.contextAttach": "Anhängen",
  "composer.menu.search": "Suchen…",
  "composer.contextPrevious": "Zurück",
  "composer.contextNext": "Weiter",
  "composer.contextLoadFailed": "Kontext konnte nicht geladen werden.",
  "composer.contextLinkRequired": "Gib einen Link ein.",
  "composer.submitFailed": "Senden fehlgeschlagen. Versuche es erneut.",
  "composer.buildingDesignChanges": "Designänderungen werden erstellt",
  "composer.cancelSend": "Abbrechen",
  "composer.attachmentsRemainAfterSubmit":
    "Die Nachricht wurde gesendet, aber einige Anhänge sind noch vorhanden. Entferne sie, bevor du erneut sendest.",
  "composer.addContext": "Kontext hinzufügen",
  "composer.contextActionFailed": "Kontext konnte nicht hinzugefügt werden.",
  "composer.contextBack": "Zurück",
  "composer.searchContext": "Kontext suchen…",
  "composer.noContextResults": "Kein passender Kontext.",
  "composer.contextPending": "Kontext wird geladen",
  "composer.contextError": "Kontext fehlgeschlagen",
  "composer.retryContext": "Kontext {{name}} erneut laden",
  "composer.contextLimitExceeded":
    "Der Kontext ist zu groß. Entferne ein Element oder füge eine kleinere Auswahl hinzu.",
  "activity.reasoning": "Überlegung",
  "activity.bucketThinking": "Denken",
  "activity.bucketResearch": "Recherche",
  "activity.bucketActions": "Aktionen",
  "activity.bucketOther": "Sonstiges",
  "activity.groupLabel": "Agentenaktivität",
  "activity.agents": "Zusammenarbeit der Agenten",
  "activity.tasks": "Agentenaufgaben",
  "activity.tasksProgress": "{{completed}} von {{total}} erledigt",
  "agent.started": "hat die Arbeit begonnen",
  "agent.resumed": "hat die Arbeit wieder aufgenommen",
  "agent.messaged": "hat eine Nachricht gesendet",
  "agent.delegated": "hat Arbeit delegiert",
  "agent.working": "arbeitet",
  "agent.workedFor": "hat {{duration}} gearbeitet",
  "agent.paused": "hat die Arbeit pausiert",
  "agent.queued": "wartet",
  "agent.completed": "hat die Arbeit abgeschlossen",
  "agent.failed": "braucht Aufmerksamkeit",
  "agent.failureReason.failed": "Nicht abgeschlossen",
  "agent.failureReason.setup": "Einrichtung nötig",
  "agent.failureReason.auth": "Zugriff abgelehnt",
  "agent.failureReason.timeout": "Zeitüberschreitung",
  "agent.failureReason.budget": "Zeit abgelaufen",
  "agent.failureReason.response": "Kein brauchbares Ergebnis",
  "agent.closed": "wurde geschlossen",
  "approvals.noApprovals": "Keine Genehmigungen",
  "approvals.noApprovalsDescription":
    "Aktionen ohne Nachfrage ausführen, im Chat dieser App und für Agenten, die du von außen verbindest. Gesperrte Aktionen fragen weiterhin, und externe Agenten gehen weiterhin über die Prüfseite, wo eine Aktion sie verlangt.",
  "approvals.actionsTitle": "Aktionen, die nachfragen können",
  "approvals.actionsDescription":
    "Wähle, welche Aktionen im Chat dieser App vor dem Ausführen nachfragen. Agenten, die du von außen verbindest, wie Claude Code, fragen weiterhin, außer „Keine Genehmigungen“ ist an.",
  "approvals.ask": "Fragen",
  "approvals.dontAsk": "Nicht fragen",
  "approvals.someCalls": "Fragt bei manchen Aufrufen",
  "approvals.locked": "Gesperrt",
  "approvals.lockedReason":
    "Die App lässt dich das nicht ausschalten. Sie fragt jedes Mal, wenn diese Aktion eine Genehmigung braucht.",
  "approvals.coveredByNoApprovals":
    "Fragt nicht, solange „Keine Genehmigungen“ an ist.",
  "approvals.saveError":
    "Diese Auswahl konnte nicht gespeichert werden. Versuche es erneut.",
  "approvals.loadError": "Die Aktionen konnten nicht geladen werden.",
  "approvals.retry": "Erneut versuchen",
  "approvals.empty": "Keine Aktion in dieser App fragt nach einer Genehmigung.",
  "approvals.askLabel": "Vor dem Ausführen von {{action}} fragen",
  "approval.alwaysAllow": "Immer erlauben",
  "approval.alwaysAllowHint":
    "Diesen exakten Befehl genehmigen und immer erlauben",
  "approval.alwaysAllowAction": "Diese Aktion immer erlauben",
  "approval.alwaysAllowActionHint":
    "Genehmigen und diese Aktion immer erlauben",
  "approval.approve": "Genehmigen",
  "approval.approved": "Genehmigt. {{tool}} wird erneut ausgeführt...",
  "approval.denied": "Abgelehnt. {{tool}} wurde nicht ausgeführt.",
  "approval.deny": "Ablehnen",
  "approval.action": "die angeforderte Aktion",
  "approval.moreOptions": "Weitere Genehmigungsoptionen",
  "approval.question": "Ausführung von {{tool}} genehmigen?",
  "approval.releaseSummary": "{{release}} in {{environment}} veröffentlichen",
  "approval.releaseSummaryWithoutEnvironment": "{{release}} veröffentlichen",
  "approval.edit": "Bearbeiten",
  "approval.editPrompt":
    "Frage mich, wie ich diese Aktion ändern möchte, bevor du es erneut versuchst.",
  "approval.pending": "Genehmigung erforderlich",
  "approval.submit": "Absenden",
  "approval.other": "Sonstiges",
  "approval.otherPlaceholder": "Antwort eingeben",
  "auth.expiredDescription":
    "Deine Sitzung ist möglicherweise abgelaufen. Melde dich ab und wieder an, um die Verbindung wiederherzustellen.",
  "auth.expiredTitle": "Sitzung abgelaufen",
  "auth.logIn": "Anmelden",
  "auth.logOut": "Abmelden",
  "auth.refreshChat": "Chat aktualisieren",
  "auth.refreshDescription":
    "Du bist angemeldet, aber diese Chatverbindung muss neu hergestellt werden.",
  "auth.refreshTitle": "Chatsitzung muss aktualisiert werden",
  "auth.requiredDescription":
    "Du musst dich anmelden, um den Agenten zu verwenden.",
  "auth.requiredTitle": "Anmeldung erforderlich",
  "commands.available": "Verfügbare Befehle",
  "commands.clear": "Neuen Chat starten (aktuellen Chat im Verlauf behalten)",
  "commands.closeHelp": "Hilfe schließen",
  "commands.help": "Diese Befehlsliste anzeigen",
  "commands.history": "Alle Chats durchsuchen",
  "commands.mention": "Dateien, Agenten oder Ressourcen erwähnen",
  "commands.new": "Entspricht /clear",
  "observability.promoteMustContain": "Antwort muss enthalten …",
  "observability.promoteMustContainOptional":
    "Optionaler Text, nach dem in der Antwort gesucht wird…",
  "observability.promoteMustContainLabel":
    "Text, der in der Antwort der hochgestuften Auswertung geprüft wird",
  "observability.promoteReviewedPromptLabel":
    "Manuell geprüfter Prompt (wird nie aus der Produktion kopiert)",
  "observability.promoteNeedsContains":
    "Dieser Lauf enthält keinen erfolgreichen Tool-Aufruf. Gib Text ein, der in der Antwort vorkommen muss, bevor du ihn hochstufst.",
  "observability.viewDetails": "Details anzeigen",
  "observability.hideDetails": "Details ausblenden",
  "observability.input": "Eingabe",
  "observability.output": "Ausgabe",
  "observability.error": "Fehler",
  "observability.metadata": "Metadaten",
  "observability.notCaptured": "Nicht erfasst",
  "observability.openFullConversation": "Vollständige Unterhaltung öffnen",
  "observability.learnAboutTab": "Mehr über diesen Tab erfahren",
  "observability.summarizeWithAgent": "Mit Agent zusammenfassen",
  "observability.regenerateSummary": "Zusammenfassung neu erstellen",
  "observability.summarizeWithAgentHelp":
    "Den Agenten bitten, diesen Thread zu lesen, Anfrage und Ergebnis zusammenzufassen und nur verifizierte Artefakte zu verknüpfen.",
  "observability.regenerateSummaryHelp":
    "Den Agenten bitten, diese Zusammenfassung anhand des neuesten Threads und verifizierter Artefakte zu aktualisieren.",
  "observability.summarySending": "Anfrage wird an den Agenten gesendet…",
  "observability.summaryQueued":
    "Anfrage in Warteschlange. Die Zusammenfassung erscheint hier, sobald der Agent sie gespeichert hat.",
  "observability.summaryFailed":
    "Anfrage konnte nicht gesendet werden. Bitte erneut versuchen.",
  "observability.summaryExpired":
    "Noch keine Zusammenfassung angezeigt. Du kannst es erneut versuchen, aber der Agent arbeitet möglicherweise noch.",
  "onboarding.back": "Zurück",
  "onboarding.authSocialSignInLabel": "Social-Login auf dem Host konfigurieren",
  "onboarding.authSocialSignInDescription":
    "Setze GOOGLE_SIGN_IN_CLIENT_ID und GOOGLE_SIGN_IN_CLIENT_SECRET oder GOOGLE_CLIENT_ID und GOOGLE_CLIENT_SECRET für die Anmeldung mit Google. Setze GITHUB_CLIENT_ID und GITHUB_CLIENT_SECRET für die Anmeldung mit GitHub.",
  "onboarding.chooseRole": "Wähle deine Rolle",
  "onboarding.customizeRole": "Wir passen das für dich an.",
  "onboarding.roleQuestion":
    "Welche Beschreibung passt am besten zu deiner Rolle?",
  "onboarding.roleHelperText":
    "Das hilft uns, deine Erfahrung zu personalisieren",
  "onboarding.roleProduct": "Produktmanager",
  "onboarding.roleDesign": "Designer",
  "onboarding.roleDeveloper": "Entwicklung",
  "onboarding.roleMarketing": "Marketing",
  "onboarding.roleSales": "Vertrieb",
  "onboarding.roleOps": "Operations",
  "onboarding.roleCreator": "Content Creator",
  "onboarding.roleStudent": "Studierende",
  "onboarding.roleEducator": "Lehrkraft",
  "onboarding.roleIndividual": "Einzelperson",
  "onboarding.roleOther": "Andere",
  "onboarding.roleOtherInputLabel": "Beschreibe deine Rolle",
  "onboarding.skipForNow": "Vorerst überspringen",
  "onboarding.builderProvisionFailedDetail":
    "Dein Builder.io-Konto konnte nicht erstellt werden. Versuche es erneut oder melde dich mit einem bestehenden Konto an.",
  "onboarding.saveRoleError": "Deine Rolle konnte nicht gespeichert werden.",
  "onboarding.builderCreateAccount": "Builder.io verwenden",
  "onboarding.builderSignInWithAccount": "Mit einem Builder.io-Konto anmelden",
  "onboarding.builderActivateDescription":
    "Erstelle oder verwende dein Builder.io-Konto erneut und aktiviere seine Gratiscredits mit einem Klick.",
  "onboarding.builderActiveCredits":
    "In aktiven Builder.io-Gratiscredits enthalten",
  "onboarding.builderCredits": "In Builder.io-Gratiscredits enthalten",
  "onboarding.builderIncludedFreeWithAccount":
    "Kostenlos mit einem Builder.io-Konto enthalten",
  "onboarding.builderMonthlyCredits":
    "15 Gratiscredits pro Tag, bis zu 60 im Monat",
  "onboarding.builderIncludedFree": "Kostenlos enthalten",
  "onboarding.builderMoreServices": "+ {{count}} weitere Dienste",
  "onboarding.builderLlmCredits": "LLM-Guthaben",
  "onboarding.builderLlmCreditsAndMoreServices":
    "LLM-Guthaben + {{count}} weitere Dienste",
  "onboarding.builderAccountCreated":
    "Builder.io-Konto erstellt und verbunden.",
  "onboarding.builderIncludedServices": "Enthaltene Dienste",
  "onboarding.builderActivateTitle": "Gratiscredits aktivieren",
  "onboarding.builderAccountExistsTitle":
    "Du hast bereits ein Builder.io-Konto",
  "onboarding.builderAccountExistsDescription":
    "Melde dich an, um dein Konto zu nutzen.",
  "onboarding.builderActivationChecking":
    "Es wird geprüft, ob die Erstellung eines neuen Kontos verfügbar ist.",
  "onboarding.builderActivationUnavailable":
    "Erstelle ein Konto oder melde dich an, um Builder.io zu verbinden.",
  "onboarding.builderActivationUnavailableInMode":
    "Erstelle ein Konto oder melde dich an, um Builder.io zu verbinden.",
  "onboarding.builderActivationCheckFailed":
    "Es konnte nicht geprüft werden, ob diese App neue Konten erstellen kann.",

  "onboarding.builderActivationDescription":
    "Erstelle ein neues Konto, um kostenlose Credits zu aktivieren, oder fahre mit einem bestehenden Konto fort.",
  "onboarding.builderOrgActivationDescription":
    "Wir erstellen dein Builder.io-Konto mit einem Klick, damit deine Organisation es nutzen kann.",
  "onboarding.builderCreateAndActivate": "Erstellen und aktivieren",
  "onboarding.builderConsentPrefix":
    "Mit der Erstellung eines Builder.io-Kontos stimmst du unseren",
  "onboarding.builderTerms": "Nutzungsbedingungen",
  "onboarding.builderPrivacy": "Datenschutzrichtlinien",
  "onboarding.builderConsentAnd": "und",
  "onboarding.builderExistingAccount": "Ich habe ein Builder.io-Konto",
  "onboarding.creditsTitle":
    "Probiere es mit 15 Gratiscredits pro Tag, bis zu 60 im Monat",
  "onboarding.creditsTitleClips":
    "Probiere es mit kostenlosem Videospeicher und 15 Credits pro Tag, bis zu 60 im Monat",
  "onboarding.creditsActivate": "Kostenlose Credits aktivieren",
  "onboarding.creditsFinePrint":
    "Dies erstellt ein kostenloses Builder.io-Konto. Mit dem Fortfahren akzeptierst du unsere",
  "onboarding.creditsMoreInfo": "Weitere Informationen",
  "onboarding.creditsSubtitle":
    "Hol dir kostenlose Credits für LLMs, Jev, Speicher und mehr für diese App mit einem Klick von Builder.io.",
  "onboarding.creditsLearnMore": "Mehr erfahren",
  "onboarding.creditsSkip": "Überspringen",
  "onboarding.creditsSkipConfirmTitle": "Bist du sicher?",
  "onboarding.creditsSkipConfirmBody":
    "Agent-Native-Apps brauchen ein verbundenes LLM, um die meisten Funktionen zu nutzen. Ohne eines funktioniert das meiste nicht.",
  "onboarding.creditsSkipGoBack": "Zurück",
  "onboarding.creditsSkipAnyway": "Trotzdem überspringen",
  "onboarding.creditsUseCustomKeys": "Eigene Schlüssel verwenden",
  "onboarding.creditsUseOwnApiKeys": "Meine eigenen API-Schlüssel verwenden",
  "onboarding.creditsAboutLabel": "Über kostenlose Credits",
  "onboarding.creditsActivating": "Gratis-Credits werden aktiviert",
  "onboarding.creditsActivatingTooltip":
    "Builder stellt kostenlose Credits für LLMs, Jev, Speicher und mehr bereit, damit du die KI-Funktionen dieser App ohne eigene Schlüssel nutzen kannst.",
  "onboarding.builderConnect": "Builder.io verbinden",
  "onboarding.builderActivating": "Builder.io-Gratiscredits werden aktiviert",
  "onboarding.builderConnecting": "Builder.io-Credits werden eingerichtet",
  "onboarding.builderProvisioningDescription":
    "Dein Builder.io-Konto wird erstellt und die kostenlosen Credits werden aktiviert.",
  "onboarding.builderCancelPending": "Verbindungsstatus wird überprüft…",
  "onboarding.builderConnectionDescription":
    "Schließe die Verbindung mit einem Klick im neuen Fenster ab.",
  "onboarding.builderReadyWithCodeChanges":
    "KI-Credits und Cloud-Codeänderungen können verwendet werden.",
  "onboarding.builderReadyCreditsOnly":
    "KI-Credits können verwendet werden. Cloud-Codeänderungen erfordern ein Builder-Projekt in den Einstellungen für Hintergrundagenten.",
  "onboarding.openBackgroundAgentSettings":
    "Einstellungen für Hintergrundagenten öffnen",
  "onboarding.capability.llm.keySummary": "Verbinde dein eigenes KI-Modell",
  "onboarding.capability.fileStorage.keySummary": "Datei-Uploads und Speicher",
  "onboarding.capability.llm.why":
    "Der Agent nutzt ein Sprachmodell, um Anfragen zu verstehen und Antworten zu erstellen.",
  "onboarding.capability.fileStorage.why":
    "Speichert hochgeladene Bilder und Dateien, damit der Agent sie im Verlauf wiederverwenden kann.",
  "onboarding.fileStorage.title": "Speicher verbinden, um Dateien hochzuladen",
  "onboarding.fileStorage.statusUnavailable":
    "Speicherstatus konnte nicht geprüft werden",
  "onboarding.fileStorage.description":
    "Nutze Builder.io (kostenlos) oder konfiguriere deinen eigenen S3-kompatiblen Objektspeicher.",
  "onboarding.fileStorage.reconnectBuilder": "Builder.io verwenden",
  "onboarding.fileStorage.custom": "Eigene Schlüssel verwenden",
  "onboarding.fileStorage.setUp": "Speicher einrichten",
  "onboarding.fileStorage.customDescription":
    "Konfiguriere einen S3-kompatiblen Bucket mit einer stabilen öffentlichen URL.",
  "onboarding.capability.voiceInput.label": "Spracheingabe",
  "onboarding.capability.voiceInput.keySummary": "Spracheingabe",
  "onboarding.capability.voiceInput.why":
    "Spracheingabe wandelt gesprochene Anfragen in Text um; Tippen funktioniert weiterhin.",
  "onboarding.capability.embeddings.label": "Semantische Vektoren",
  "onboarding.capability.embeddings.keySummary": "Semantische Vektoren",
  "onboarding.capability.embeddings.why":
    "Semantische Vektoren verbessern die semantische Suche. Die Stichwortsuche funktioniert auch ohne sie.",
  "onboarding.capability.webSearch.label": "Websuche",
  "onboarding.capability.webSearch.keySummary": "Websuche",
  "onboarding.capability.webSearch.why":
    "Durchsuche aktuelle öffentliche Webquellen. Die von Builder verwaltete Suche nutzt enthaltene Builder-KI-Credits, daher ist kein separater Such-API-Schlüssel erforderlich.",
  "onboarding.capability.systemOne.why":
    "Jev ist ein optionales Entscheidungsmodell, das vor der ersten Modellanfrage des Agenten passende Tools und Skills auswählt.",
  "onboarding.capability.assetsImageGeneration.label": "Bilderzeugung",
  "onboarding.capability.assetsImageGeneration.keySummary":
    "Builder-Credits oder Schlüssel eines Bildanbieters",
  "onboarding.capability.assetsImageGeneration.why":
    "Bilderzeugung ist der Kernworkflow für markengerechte Assets.",
  "onboarding.capability.assetsVideoGeneration.label": "Videogenerierung",
  "onboarding.capability.assetsVideoGeneration.keySummary":
    "Gemini-API-Schlüssel",
  "onboarding.capability.assetsVideoGeneration.why":
    "Videogenerierung ist optional; der Kernworkflow von Assets ist die Bilderzeugung.",
  "onboarding.capability.clipsObjectStorage.label": "Objektspeicher",
  "onboarding.capability.clipsObjectStorage.keySummary":
    "Builder-Speicher oder S3-kompatibler Bucket",
  "onboarding.capability.clipsObjectStorage.why":
    "Du kannst Clips ohne Speicher aufnehmen, ansehen und herunterladen. Verbinde dauerhaften Objektspeicher, damit Aufnahmen auf mehreren Geräten verfügbar sind und geteilt werden können.",
  "onboarding.capability.clipsTranscription.keySummary":
    "Schlüssel eines Sprache-zu-Text-Anbieters",
  "onboarding.capability.about": "Über {{label}}",
  "onboarding.capability.why": "Warum {{label}} benötigt wird",
  "onboarding.openAiKeySettings": "KI-Schlüsseleinstellungen öffnen",
  "aboutAgentNative.title": "Über Agent-Native",
  "aboutAgentNative.version": "Version",
  "aboutAgentNative.environment": "Umgebung",
  "aboutAgentNative.build": "Build",
  "aboutAgentNative.copyDiagnostics": "Diagnosedaten kopieren",
  "aboutAgentNative.unknown": "Unbekannt",
  "common.agent": "Agent",
  "common.you": "Du",
  "agentPanel.mode": "Modus",
  "agentPanel.hostChatFailed":
    "Konnte nicht an den Chat gesendet werden. Versuche es erneut.",
  "agentPanel.hostChatDraft":
    "Dieser Chat kann keinen Entwurf aufnehmen. Gib deine Anfrage im Chat ein.",
  "agentPanel.hostChatAttachments":
    "Dieser Chat kann diese Anhänge nicht empfangen.",
  "agentPanel.hostChatTextOnly":
    "Nur der Text wurde gesendet. Dieser Chat kann keine Anhänge empfangen.",
  "agentPanel.uiMode": "Benutzeroberfläche",
  "agentPanel.keyScope": "Schlüsselbereich",
  "agentPanel.personalKeyScope": "Persönlich",
  "agentPanel.organizationKeyScope": "Organisation",
  "agentPanel.personalKeyInEffect":
    "Dein persönlicher Schlüssel wird verwendet.",
  "agentPanel.organizationKeyInEffect":
    "Der Organisationsschlüssel wird verwendet.",
  "agentPanel.sharedKeyInEffect": "Ein gemeinsamer Schlüssel wird verwendet.",
  "agentPanel.useOrganizationKey": "Organisationsschlüssel verwenden",
  "agentPanel.keyStatusUnavailable": "Der Schlüsselstatus ist nicht verfügbar.",
  "agentPanel.saveScopeRoleUnavailable":
    "Deine Rolle in der Organisation konnte nicht geladen werden, daher können noch keine Schlüssel gespeichert werden.",
  "agentPanel.chatgptSubscriptionPopupBlocked":
    "Erlaube Pop-ups für diese Website und versuche es erneut.",
  "agentPanel.chatgptSubscriptionTitle": "ChatGPT-Abonnement",
  "agentPanel.chatgptSubscriptionDescription":
    "Experimenteller Codex-Zugriff über dein ChatGPT-Abonnement.",
  "agentPanel.chatgptSubscriptionInUse": "Wird verwendet",
  "agentPanel.chatgptSubscriptionConnected": "Verbunden",
  "agentPanel.chatgptSubscriptionConnecting": "Wird verbunden…",
  "agentPanel.chatgptSubscriptionReconnect": "Erneut verbinden",
  "agentPanel.chatgptSubscriptionConnect": "ChatGPT verbinden",
  "agentPanel.chatgptSubscriptionUse": "Im Chat verwenden",
  "agentPanel.chatgptSubscriptionDisconnect": "Trennen",
  "agentHostNudge.sidebarTitle": "{{agent}}-Chat verwenden",
  "agentHostNudge.sidebarDescription":
    "Du chattest bereits mit {{agent}}. Bitte ihn, direkt mit dieser App zu arbeiten.",
  "agentHostNudge.promptTitle": "Stattdessen {{agent}} fragen",
  "agentHostNudge.promptDescription":
    "Du kannst {{agent}} bitten, dies hier zu erstellen oder zu ändern.",
  "agentHostNudge.useThisChat": "Diesen Chat verwenden",
  "agentHostNudge.useThisPrompt": "Diese Eingabe verwenden",
  "common.cancel": "Abbrechen",
  "common.collapse": "Einklappen",
  "common.connect": "Verbinden",
  "common.continue": "Fortfahren",
  "common.copied": "Kopiert",
  "common.copy": "Kopieren",
  "common.details": "Details",
  "common.dismiss": "Schließen",
  "common.dismissError": "Fehler schließen",
  "common.expand": "Aufklappen",
  "common.loading": "Wird geladen...",
  "common.no": "Nein",
  "common.retry": "Erneut versuchen",
  "common.chunkLoadFailed":
    "Das Laden ist fehlgeschlagen. Bitte versuche es erneut.",
  "personalization.tab": "Personalisierung",
  "personalization.customInstructions": "Eigene Anweisungen",
  "personalization.customInstructionsHelp":
    "Sie werden in Ihrer persönlichen AGENTS.md gespeichert und in jedem Gespräch angewendet.",
  "personalization.customInstructionsPlaceholder":
    "Beschreiben Sie, wie der Agent mit Ihnen arbeiten soll.",
  "personalization.memoryInstructions": "Erinnerungsvorgaben",
  "personalization.memoryInstructionsHelp":
    "Legen Sie fest, was der Agent speichern und weglassen soll.",
  "personalization.memoryInstructionsPlaceholder":
    "Zum Beispiel: wichtige Kontakte merken, einmalige Besorgungen auslassen.",
  "personalization.saved": "Gespeichert",
  "common.save": "Speichern",
  "agents.hostedAgent": "Gehosteter Agent",
  "agents.provider": "Anbieter",
  "agents.providerA2A": "A2A-Agent (Foundry, Gemini oder benutzerdefiniert)",
  "agents.providerAnthropic": "Von Anthropic verwaltete Agents",
  "agents.agentId": "Agent-ID",
  "agents.agentIdPlaceholder": "agent_...",
  "agents.environmentId": "Umgebungs-ID",
  "agents.environmentIdPlaceholder": "env_...",
  "agents.apiBaseUrl": "API-Basis-URL (optional)",
  "agents.apiBaseUrlPlaceholder": "https://api.anthropic.com",
  "agents.managedAgentIncomplete":
    "Vervollständige die Felder für Anthropic Managed Agents.",
  "agents.managedAgentCheck":
    "Die Verbindung wird geprüft, wenn du aus dem Chat delegierst.",
  "agents.managedAgentSaved":
    "Anthropic Managed Agent gespeichert. Delegiere aus dem Chat an ihn.",
  "agents.cardUrl": "URL der Agentenkarte",
  "agents.cardUrlPlaceholder": "https://host.example/agent-card.json",
  "agents.authType": "Authentifizierung",
  "agents.authNone": "Keine Authentifizierung",
  "agents.authBearer": "Bearer-Token",
  "agents.authClientCredentials": "OAuth-Client-Anmeldedaten",
  "agents.chooseCredential": "Anmeldedaten auswählen",
  "agents.vault": "Tresor",
  "agents.tokenUrl": "Token-URL",
  "agents.clientId": "Client-ID",
  "agents.scope": "Bereich",
  "agents.authIncomplete":
    "Vervollständige die Authentifizierungsfelder des gehosteten Agenten.",
  "agents.invalidUrl":
    "Agent-URLs müssen HTTPS verwenden; für localhost oder Loopback-Entwicklungs-URLs ist HTTP zulässig.",
  "agents.statusReachable": "Erreichbar",
  "agents.statusAuthRejected": "Authentifizierung abgelehnt",
  "agents.statusNoJsonRpc": "Kein JSON-RPC",
  "agents.directoryTab": "Agent-Verzeichnis",
  "agents.directoryPageHint":
    "Finden Sie ein Agent-Backend und verbinden Sie es mit Ihrem Workspace.",
  "agents.directorySearch": "Anbieter durchsuchen",
  "agents.directoryProviders": "Anbieter",
  "agents.directoryManual": "Per URL hinzufügen",
  "agents.directoryA2A": "A2A",
  "agents.directoryManaged": "Verwaltete API",
  "agents.directoryFoundry": "Microsoft Foundry",
  "agents.directoryFoundryHint":
    "Verbinden Sie einen Foundry-Agenten über A2A.",
  "agents.directoryGemini": "Gemini Enterprise",
  "agents.directoryGeminiHint":
    "Verbinden Sie einen Gemini-Enterprise-Agenten über A2A.",
  "agents.directoryAnthropic": "Von Anthropic verwaltete Agents",
  "agents.directoryAnthropicHint":
    "Verbinden Sie Sitzungen und Genehmigungen von Anthropic.",
  "agents.directoryNoMatches": "Keine Anbieter passen zu Ihrer Suche.",
  "agents.directoryRegistry": "Globales A2A-Register",
  "agents.directoryRegistryHint":
    "Durchsuchen Sie öffentliche Agent-Karten und prüfen Sie sie vor dem Verbinden.",
  "agents.directoryBrowse": "Register durchsuchen",
  "agents.formName": "Name",
  "agents.formUrl": "URL",
  "agents.formUrlPlaceholder": "URL (z. B. http://localhost:8085)",
  "agents.formDescription": "Beschreibung",
  "agents.formDescriptionPlaceholder": "Beschreibung (optional)",
  "agents.formCheck": "Prüfen",
  "agents.formAdd": "Hinzufügen",
  "agents.formAdding": "Wird hinzugefügt",
  "agents.formAddAnyway": "Trotzdem hinzufügen",
  "agents.formRemove": "Entfernen",
  "agents.formSaveFailed": "Der Agent konnte nicht gespeichert werden.",
  "agents.formAddFailed": "Der Agent konnte nicht hinzugefügt werden.",
  "agents.checkFailed": "Prüfung fehlgeschlagen",
  "agents.checkFailedStatus": "Prüfung fehlgeschlagen ({{status}})",
  "agents.checkNotReachable": "Nicht erreichbar",
  "agents.checkLive": "Live · {{scheme}}",
  "agents.checkNoAuthScheme": "kein Authentifizierungsschema angegeben",
  "agents.checkTokenRejected":
    "die Gegenstelle hat unser Token abgelehnt, daher liefern Aufrufe in der Produktion 401",
  "agents.checkTokenUnverified": "unser Token konnte nicht geprüft werden",
  "agents.checkTokenUnverifiedReason":
    "unser Token konnte nicht geprüft werden ({{reason}})",
  "agents.checkTokenWorks": "unser Token funktioniert",
  "agents.checkReadsRequireAuth": "Lesezugriffe erfordern Authentifizierung",
  "agents.checkPublicSkills": "öffentliche Skills: {{count}}",
  "agents.unreachableHint":
    "Die App läuft vielleicht noch nicht. Du kannst sie trotzdem hinzufügen.",
  "agents.addedOneWay":
    "{{name}} wurde nur auf deiner Seite hinzugefügt. Die Registrierung ist einseitig, daher kennt {{name}} diese App erst, wenn du sie dort ebenfalls hinzufügst.",
  "agents.openPeerSettings": "Einstellungen von {{name}} öffnen",
  "agents.syncSecret": "Secret mit Apps synchronisieren",
  "agents.noSharedSecret": "Noch kein gemeinsames Secret festgelegt.",
  "agents.noSharedSecretLink": "Lege zuerst eines auf der Team-Seite fest.",
  "agents.askOwnerSyncSecret":
    "Bitte den Workspace-Inhaber, das gemeinsame Secret zu synchronisieren.",
  "common.saveFailed": "Speichern fehlgeschlagen",
  "common.saveFailedStatus": "Speichern fehlgeschlagen ({{status}})",
  "common.saving": "Wird gespeichert...",
  "common.settings": "Einstellungen",
  "common.waiting": "Warten...",
  "common.yes": "Ja",
  "composer.attachmentError": "Der Anhang konnte nicht verarbeitet werden.",
  "composer.dropToAttach": "Zum Anhängen hier ablegen",
  "composer.droppedFileError":
    "Die abgelegte Datei konnte nicht hinzugefügt werden. Versuche ein anderes Format.",
  "composer.openDesktop": "Öffne Desktop, um diesen Chat zu verwenden.",
  "composer.removeAttachment": "{{name}} entfernen",
  "composer.attachmentReadFailed": "Datei konnte nicht gelesen werden",
  "composer.attachmentTooLarge": "Datei ist größer als 8 MB",
  "composer.attachmentNotUtf8": "Datei ist kein UTF-8-Text",
  "composer.scrollToBottom": "Nach unten scrollen",
  "composer.skipToMessageBox": "Zum Nachrichtenfeld springen",
  "composer.suggestedPrompts": "Vorgeschlagene Prompts",
  "composer.stopResponse": "Antwort stoppen",
  "composer.subAgentReadOnly":
    "Sende Nachrichten an den Orchestrator-Chat – dieser Unteragent läuft automatisch",
  "empty.loadingChat": "Chat wird geladen...",
  "empty.prompt": "Wie kann ich dir helfen?",
  "error.afterDuration": "{{headline}} nach {{duration}}",
  "error.chatgptPlanUsageLimit":
    "Das Nutzungslimit deines ChatGPT-Plans ist erreicht.",
  "error.chatgptPlanUsageUnavailable":
    "OpenAI konnte das Nutzungslimit dieses ChatGPT-Plans nicht prüfen. Prüfe deine ChatGPT-Nutzung oder versuche es mit einem anderen Modell.",
  "error.failed": "Der Agent-Lauf ist vor Abschluss fehlgeschlagen.",
  "error.render": "Dieser Inhalt konnte nicht angezeigt werden.",
  "error.stopped": "Der Agent wurde vor Abschluss gestoppt",
  "header.switchToCli": "Zur CLI wechseln",
  "history.active": "Aktiv",
  "history.empty": "Noch keine Chats",
  "history.loadOlder": "Ältere Chats laden",
  "history.noMatches": "Keine passenden Chats",
  "history.open": "Geöffnet",
  "history.pinned": "Angeheftet",
  "history.search": "Chats durchsuchen...",
  "history.searching": "Suche läuft...",
  "history.untitledChat": "Chat",
  "history.yesterday": "Gestern",
  "history.today": "Heute",
  "commandMenu.systemGroup": "Anwendung",
  "share.alreadyInvited": "Bereits eingeladen",
  "share.notInvitedToPage": "Nicht zur Seite eingeladen",
  "history.mine": "Meine Chats",
  "history.sharedWithYou": "Mit dir geteilt",
  "history.showAll": "Alle anzeigen",
  "history.showLess": "Weniger anzeigen",
  "history.loadMore": "Mehr laden",
  "history.loadingMore": "Laden...",
  "history.retry": "Erneut versuchen",
  "history.loadFailed": "Chats konnten nicht geladen werden",
  "history.loadMoreFailed": "Weitere Chats konnten nicht geladen werden",
  "history.emptyMine": "Noch keine Chats",
  "history.emptyShared": "Es wurden noch keine Chats mit dir geteilt",
  "history.ownedBy": "Eigentümer: {{name}}",
  "history.accessDirect": "Mit dir geteilt",
  "history.accessOrganization": "Mit deiner Organisation geteilt",
  "history.copyLink": "Link kopieren",
  "history.linkCopied": "Link kopiert",
  "history.copyLinkFailed": "Link konnte nicht kopiert werden",
  "history.onlyYou": "Nur du",
  "history.hide": "Aus meiner Liste ausblenden",
  "history.hidden": "Aus deiner Liste ausgeblendet",
  "history.undo": "Rückgängig",
  "history.hideFailed": "Chat konnte nicht ausgeblendet werden",
  "history.unhideFailed": "Chat konnte nicht wiederhergestellt werden",
  "integrations.availableSection": "Verfügbare Integrationen",
  "integrations.connectedSection": "Verbunden",
  "integrations.goToApiKeys": "Zu den API-Schlüsseln",
  "integrations.goToIntegrations": "Zu den Integrationen",
  "integrations.lookingForApiKeys":
    "Suchst du stattdessen einen API-Schlüssel?",
  "integrations.lookingForProviders": "Suchst du OAuth- oder MCP-Anbieter?",
  "integrations.manage": "Verwalten",
  "integrations.recommended": "Empfohlen",
  "integrations.subtitle": "Verbinde die Tools, die dein Agent nutzen kann.",
  "mcpIntegrations.menuLabel": "Integrationen",
  "mcpApps.optionalPeerRequired":
    "Diese MCP-App benötigt das Paket {{packageName}}. Installiere es mit {{installCommand}}.",
  "mcpIntegrations.menuDescription":
    "Tools und Dienste mit dem Agenten verbinden",
  "mcpIntegrations.title": "Integrationen verbinden",
  "mcpIntegrations.description":
    "Durchsuche {{count}} Agent-Integrationen oder füge eine eigene hinzu.",
  "mcpIntegrations.searchPlaceholder": "Integrationen durchsuchen",
  "mcpIntegrations.addYourOwn": "Eigene hinzufügen",
  "mcpIntegrations.noMatches": "Keine Integrationen passen zu dieser Suche.",
  "mcpIntegrations.connected": "Verbunden",
  "mcpIntegrations.connectionError": "Verbindungsfehler",
  "mcpIntegrations.connectionErrorReason": "Grund: {{reason}}",
  "mcpIntegrations.reconnect": "Erneut verbinden",
  "mcpIntegrations.reconnecting": "Wird erneut verbunden…",
  "mcpIntegrations.reconnectFailed":
    "Erneutes Verbinden fehlgeschlagen: {{error}}",
  "mcpIntegrations.configure": "Konfigurieren",
  "mcpIntegrations.connect": "Verbinden",
  "mcpIntegrations.connectWithOAuth": "Verbinden",
  "mcpIntegrations.connecting": "Wird verbunden…",
  "mcpIntegrations.useApiToken": "API-Token verwenden",
  "mcpIntegrations.customOAuthDefault": "Mit OAuth anmelden",
  "mcpIntegrations.customHeadersMode": "API-Schlüssel verwenden",
  "mcpIntegrations.useApiKeyInstead": "Stattdessen API-Schlüssel verwenden",
  "mcpIntegrations.useOAuthInstead": "Stattdessen OAuth verwenden",
  "mcpIntegrations.connectSuggestion":
    "Verbinde {{name}}, um es im Chat zu nutzen",
  "mcpIntegrations.connectSuggestionWithApiToken":
    "Verbinde {{name}} mit einem API-Token, um es im Chat zu nutzen",
  "mcpIntegrations.dismissSuggestion": "Integrationsvorschlag schließen",
  "mcpIntegrations.backToIntegrations": "Zurück zu den Integrationen",
  "mcpIntegrations.customTitle": "Eigene Agent-Integration hinzufügen",
  "mcpIntegrations.configureTitle": "{{name}} konfigurieren",
  "mcpIntegrations.presetNoAuthDescription":
    "Die Standardwerte sind bereits ausgefüllt. Teste den Endpunkt oder verbinde ihn jetzt.",
  "mcpIntegrations.presetAuthDescription":
    "Die Standardwerte sind bereits ausgefüllt. Füge vor dem Verbinden alle erforderlichen Autorisierungsangaben hinzu.",
  "mcpIntegrations.customDescription":
    "Füge einen Streamable HTTP- oder SSE-Endpunkt und optionale Header ein.",
  "mcpIntegrations.oauthNotice":
    "Dieser Anbieter erfordert in der Regel eine OAuth-Einrichtung. Folge der Dokumentation des Anbieters oder füge einen Authorization-Header hinzu, wenn dein Endpunkt tokenbasierten Zugriff unterstützt.",
  "mcpIntegrations.providerSetupRequired":
    "Einrichtung beim Anbieter erforderlich",
  "mcpIntegrations.providerSetupDescription":
    "Schließe zuerst die erforderliche Einrichtung in {{name}} ab. Kehre dann hierher zurück, um dein Konto zu verbinden.",
  "mcpIntegrations.providerSetupFormDescription":
    "Schließe die Einrichtung beim Anbieter ab, bevor du dein Konto verbindest.",
  "mcpIntegrations.continueToConnect": "Mein Konto verbinden",
  "mcpIntegrations.setupTitle": "{{name}} verbinden",
  "mcpIntegrations.personal": "Persönlich",
  "mcpIntegrations.personalConnection": "Persönliche Verbindung",
  "mcpIntegrations.organization": "Organisation",
  "mcpIntegrations.scopeQuestion": "Wer soll diese Verbindung nutzen können?",
  "mcpIntegrations.scopeChoiceTitle": "Wer soll das nutzen?",
  "mcpIntegrations.scopeChoiceDescription":
    "Wähle, wo diese Verbindung verfügbar ist.",
  "mcpIntegrations.connectForMe": "Für mich verbinden",
  "mcpIntegrations.setUpForWorkspace": "Für den Workspace einrichten",
  "mcpIntegrations.workspaceAdminRequired":
    "Inhaber oder Admin des Workspace erforderlich.",
  "mcpIntegrations.workspaceJoinRequired": "Tritt zuerst einem Workspace bei.",
  "mcpIntegrations.personalOnlyDescription":
    "Für diese Integration werden nur persönliche Verbindungen unterstützt.",
  "mcpIntegrations.workspaceOnlyDescription":
    "Diese Integration wird einmal für den gesamten Workspace verbunden und kann daher nicht nur mit deinem Konto verbunden werden. Ein Inhaber oder Admin des Workspace kann sie einrichten.",
  "mcpIntegrations.loadingScopeMetadata": "Verbindungsbereich wird geladen…",
  "mcpIntegrations.retry": "Erneut versuchen",
  "mcpIntegrations.retrying": "Wird erneut versucht…",
  "mcpIntegrations.personalDescription":
    "Nur du kannst diese Verbindung nutzen.",
  "mcpIntegrations.sharedWithWorkspace": "Mit dem Workspace geteilt",
  "mcpIntegrations.organizationDescription":
    "Berechtigte Workspace-Mitglieder können diese Verbindung nutzen. Die Berechtigungen des Anbieters gelten weiterhin.",
  "mcpIntegrations.serverNameRequired":
    "Gib einen Integrationsnamen ein, bevor du dich mit OAuth verbindest.",
  "mcpIntegrations.serverName": "Integrationsname",
  "mcpIntegrations.url": "URL",
  "mcpIntegrations.fieldDescription": "Beschreibung",
  "mcpIntegrations.headers": "Header",
  "mcpIntegrations.serverNamePlaceholder": "Integrationsname",
  "mcpIntegrations.urlPlaceholder": "https://example.com/agent-integration",
  "mcpIntegrations.descriptionPlaceholder": "Beschreibung (optional)",
  "mcpIntegrations.headersPlaceholder": "Authorization: Bearer <token>",
  "mcpIntegrations.openSetupDocs": "Einrichtungsdokumentation öffnen",
  "mcpIntegrations.viewSetup": "Einrichtungsanleitung öffnen",
  "mcpIntegrations.test": "Testen",
  "mcpIntegrations.testing": "Wird getestet…",
  "mcpIntegrations.toolsAvailable_one": "{{count}} Tool verfügbar",
  "mcpIntegrations.toolsAvailable_other": "{{count}} Tools verfügbar",
  "mcpIntegrations.failed": "Fehlgeschlagen",
  "mcpIntegrations.docsLabel": "Dokumentation zu {{name}} ansehen",
  "mcpIntegrations.catalog.context7.description":
    "Aktuelle Bibliotheksdokumentation in Agent-Chats abrufen.",
  "mcpIntegrations.catalog.context7.useCase":
    "Dokumentation, technische Referenz, API-Dokumentation, Framework-Anleitungen",
  "mcpIntegrations.catalog.sentry.description":
    "Issues, Events und Debugging-Daten untersuchen.",
  "mcpIntegrations.catalog.sentry.useCase":
    "Fehlerüberwachung, Debugging, Performance, Absturzberichte",
  "mcpIntegrations.catalog.fullstory.description":
    "Verhaltensanalysen lesen und Session-Replays untersuchen.",
  "mcpIntegrations.catalog.fullstory.useCase":
    "Produktanalyse, Session-Replay, qualitatives Nutzerverhalten, User Research",
  "mcpIntegrations.catalog.fullstory.setupNote":
    "FullStory MCP ist derzeit in der Beta. Ein Admin der FullStory-Organisation muss die StoryAI-Funktionen und den Schalter für das Model Context Protocol aktivieren.",
  "mcpIntegrations.catalog.amplitude.description":
    "Mit Amplitude-Produktanalysen arbeiten und sie lesen.",
  "mcpIntegrations.catalog.amplitude.useCase":
    "Produktanalyse, Diagramme, Dashboards, Kohorten, Experimente",
  "mcpIntegrations.catalog.amplitude.setupNote":
    "Amplitude MCP nutzt OAuth über Streaming-HTTP. Der Standard-Endpunkt gilt für Datenspeicherung in den USA. Verwende den EU-Endpunkt von Amplitude, wenn das Konto Datenspeicherung in der EU erfordert.",
  "mcpIntegrations.catalog.sigma.description":
    "Sigma-Workbooks und -Dashboards durchsuchen, erkunden und analysieren.",
  "mcpIntegrations.catalog.sigma.useCase":
    "Analytics, Dashboards, Workbooks, Datenexploration, Business Intelligence",
  "mcpIntegrations.catalog.sigma.setupNote":
    "Die MCP-URL von Sigma ist organisationsspezifisch. Öffne in Sigma Profile > Integrations > Connect Sigma to AI tools, kopiere die URL und füge sie hier ein. Sigma MCP unterstützt derzeit Suche, Metadaten-Exploration und Analyse. Das Erstellen und Importieren von Dashboards oder Workbooks ist über diese Verbindung nicht möglich.",
  "mcpIntegrations.catalog.notion.description":
    "Seiten und Teamwissen durchsuchen.",
  "mcpIntegrations.catalog.notion.useCase":
    "Dokumentation, Wissensmanagement, Notizen, Content-Erstellung",
  "mcpIntegrations.catalog.notion.setupNote":
    "Die Notion-Integration nutzt OAuth auf Benutzerebene. Enterprise-Workspaces können die Nutzung von Integrationen prüfen und Clients zulassen oder blockieren. Verbinde dich nach Änderungen an den Admin-Richtlinien erneut.",
  "mcpIntegrations.catalog.granola.description":
    "Meeting-Notizen, Transkripte und Aufgaben durchsuchen.",
  "mcpIntegrations.catalog.granola.useCase":
    "Meeting-Notizen, Aufnahmen, Transkripte, Aufgaben, Follow-ups",
  "mcpIntegrations.catalog.granola.setupNote":
    "Die Granola-Integration nutzt OAuth im Browser. Autorisiere das angemeldete Granola-Konto und prüfe, auf welche Meeting-Notizen und Transkripte der Agent zugreifen kann.",
  "mcpIntegrations.catalog.gong.description":
    "Gong-Anrufe durchsuchen und Erkenntnisse zu Accounts und Deals gewinnen.",
  "mcpIntegrations.catalog.gong.useCase":
    "Verkaufsgespräche, Transkripte, Deal-Erkenntnisse, Account-Zusammenfassungen",
  "mcpIntegrations.catalog.gong.setupNote":
    "Ein technischer Gong-Admin muss eine MCP-Integration mit persönlicher oder geteilter Autorisierung erstellen. Bei manueller Registrierung speicherst du die generierte Client-ID und das Secret als Workspace-Secrets `GONG_MCP_CLIENT_ID` und `GONG_MCP_CLIENT_SECRET`; die automatische Registrierung benötigt keine Client-Zugangsdaten.",
  "mcpIntegrations.catalog.semgrep.description":
    "Code auf Sicherheitsbefunde scannen.",
  "mcpIntegrations.catalog.semgrep.useCase":
    "Sicherheitsscans, Erkennung von Schwachstellen, Codeanalyse",
  "mcpIntegrations.catalog.linear.description":
    "Linear-Issues lesen und schreiben.",
  "mcpIntegrations.catalog.linear.useCase":
    "Projektmanagement, Issue-Tracking, Planung, Fehlerberichte",
  "mcpIntegrations.catalog.apollo.description":
    "Apollo-GTM-Daten durchsuchen, anreichern und verwalten.",
  "mcpIntegrations.catalog.apollo.useCase":
    "Prospecting, Datenanreicherung, Kontakte, Sequenzen, Account-Recherche",
  "mcpIntegrations.catalog.apollo.setupNote":
    "Apollo MCP nutzt OAuth auf Benutzerebene und benötigt keinen Apollo-API-Schlüssel. Die Berechtigungen deines Apollo-Tarifs, Credits und die Einschränkungen des Anbieters zum Modelltraining gelten weiterhin.",
  "mcpIntegrations.catalog.commonRoom.description":
    "Käufersignale, Kontakte und Organisationen recherchieren.",
  "mcpIntegrations.catalog.commonRoom.useCase":
    "Käuferinformationen, Produktsignale, Kaufabsicht, Kontaktanreicherung",
  "mcpIntegrations.catalog.commonRoom.setupNote":
    "Common Room MCP nutzt OAuth pro Benutzer und berücksichtigt die Workspace-Rolle des autorisierten Benutzers. Eventuell muss ein Administrator die MCP-Verbindung für die Instanz aktivieren.",
  "mcpIntegrations.catalog.exa.description":
    "Mit Exa das Web durchsuchen und Seiten abrufen.",
  "mcpIntegrations.catalog.exa.useCase":
    "Websuche, Recherche, Codesuche, Seitenabruf",
  "mcpIntegrations.catalog.exa.setupNote":
    "Der Remote-MCP-Endpunkt von Exa unterstützt eine einfache kostenlose Nutzung ohne Schlüssel. Füge über die Header-Konfiguration des Anbieters einen Exa-API-Schlüssel hinzu, wenn du höhere Limits oder zusätzliche Tools brauchst.",
  "mcpIntegrations.catalog.supabase.description":
    "Daten, Authentifizierung und Backend-Dienste verwalten.",
  "mcpIntegrations.catalog.supabase.useCase":
    "Datenbank, Authentifizierung, Speicher, Edge Functions",
  "mcpIntegrations.catalog.neon.description":
    "Mit serverlosen Postgres-Projekten arbeiten.",
  "mcpIntegrations.catalog.neon.useCase":
    "Datenbankverwaltung, serverloses Postgres, Datenspeicherung",
  "mcpIntegrations.catalog.stripe.description":
    "Zahlungen, Abonnements und Kunden verwalten.",
  "mcpIntegrations.catalog.stripe.useCase":
    "Zahlungen, Abonnements, Rechnungsstellung, Kundenverwaltung",
  "mcpIntegrations.catalog.atlassian.description":
    "Jira-Issues und Confluence-Inhalte lesen und schreiben.",
  "mcpIntegrations.catalog.atlassian.useCase":
    "Projektmanagement, Issue-Tracking, Dokumentation, Teamzusammenarbeit",
  "mcpIntegrations.catalog.atlassian.setupNote":
    "Bitte deinen Atlassian-Admin, die Domain der Clips-App zuzulassen und Rovo/MCP mit Lese-, Schreib- und Suchberechtigungen für deine Jira-Site zu aktivieren.",
  "mcpIntegrations.catalog.cloudflare.description":
    "Cloudflare-Dienste über die Integration durchsuchen und betreiben.",
  "mcpIntegrations.catalog.cloudflare.useCase":
    "DNS, Workers, Domains, Sicherheit, Observability, Plattform-APIs",
  "mcpIntegrations.catalog.cloudflare.setupNote":
    "Das Verzeichnis der verwalteten Cloudflare-Integrationen enthält produktspezifische Integrationen und die umfassende API-Integration. Prüfe die Berechtigungsbereiche und wähle den engsten Endpunkt, der zu deinem Workflow passt.",
  "mcpIntegrations.catalog.grafana.description":
    "Metriken, Logs und Observability-Daten aus Grafana Cloud abfragen.",
  "mcpIntegrations.catalog.grafana.useCase":
    "Observability, Metriken, Logs, Traces, Dashboards",
  "mcpIntegrations.catalog.grafana.setupNote":
    "Grafana Cloud MCP ist in der öffentlichen Vorschau und erfordert MCP-Zugriff auf Grafana Cloud Assistant. Es funktioniert nur mit gehostetem Grafana Cloud. Selbst gehostetes Grafana benötigt den lokalen MCP-Server.",
  "mcpIntegrations.catalog.gitlab.description":
    "GitLab-Projekte, Issues und Merge Requests lesen und verwalten.",
  "mcpIntegrations.catalog.gitlab.useCase":
    "Repositorys, Issues, Merge Requests, CI/CD, Codeanalysen",
  "mcpIntegrations.catalog.gitlab.setupNote":
    "Die GitLab-Integration ist derzeit in der Beta. Auf GitLab.com muss ein Admin einer Gruppe der obersten Ebene den Integrationszugriff erlauben, bevor OAuth abgeschlossen werden kann. Selbstverwaltete Instanzen haben eine entsprechende Instanzeinstellung.",
  "mcpIntegrations.catalog.figma.description":
    "Figma-Designkontext und Canvas-Aktionen in einen Agenten bringen.",
  "mcpIntegrations.catalog.figma.useCase":
    "Designdateien, Komponenten, Variablen, Designsysteme, Canvas",
  "mcpIntegrations.catalog.figma.setupNote":
    "Die Figma-Integration lässt nur Clients aus dem Integrationskatalog von Figma zu, daher kann sich Agent-Native noch nicht mit diesem Remote-Endpunkt verbinden. Nutze als Alternative die Figma REST API mit einem persönlichen Zugriffstoken, um Datei- und Knotenkontext zu lesen. Canvas-Aktionen bleiben nicht verfügbar, bis Figma Agent-Native freigibt.",
  "mcpIntegrations.catalog.canva.description":
    "Canva-Designs und -Assets durchsuchen, erstellen und aktualisieren.",
  "mcpIntegrations.catalog.canva.useCase":
    "Designs, Vorlagen, Assets, Brand Kits, Exporte, Zusammenarbeit",
  "mcpIntegrations.catalog.canva.setupNote":
    "Die Canva-Integration nutzt OAuth pro Benutzer und erfordert, dass Clients die Domains canva.com und canva.ai von Canva zulassen. Prüfe vor dem Verbinden die aktuelle Weiterleitungs- und Client-Einrichtung in der Integrationsdokumentation von Canva.",
  "mcpIntegrations.catalog.vercel.description":
    "Vercel-Dokumentation durchsuchen und Projekte, Deployments und Logs untersuchen.",
  "mcpIntegrations.catalog.vercel.useCase":
    "Deployments, Projekte, Logs, Domains, Hosting, Dokumentation",
  "mcpIntegrations.catalog.vercel.setupNote":
    "Die Vercel-Integration akzeptiert nur geprüfte und freigegebene KI-Clients. Agent-Native muss in die Liste der unterstützten Clients von Vercel aufgenommen werden, bevor eine allgemeine Framework-Verbindung funktioniert.",
  "mcpIntegrations.catalog.github.description":
    "Repositorys, Issues, Pull Requests und Codekontext lesen.",
  "mcpIntegrations.catalog.github.useCase":
    "Repositorys, Issues, Pull Requests, Code, Engineering-Analysen",
  "mcpIntegrations.catalog.github.setupNote":
    "Der Anmeldeanbieter von GitHub erlaubt Apps nicht, sich selbst zu registrieren, daher kann die Schaltfläche „Verbinden“ OAuth nicht abschließen. Verbinde dich stattdessen mit einem persönlichen GitHub-Zugriffstoken. Beachte, dass Organisationen OAuth App Access Policies erzwingen können.",
  "mcpIntegrations.catalog.slack.description":
    "Slack-Unterhaltungen durchsuchen und über die Integration Workspace-Aktionen ausführen.",
  "mcpIntegrations.catalog.slack.useCase":
    "Nachrichten, Kanäle, Personen, Unternehmenswissen, Workflows",
  "mcpIntegrations.catalog.slack.setupNote":
    "Die Slack-Integration erfordert eine registrierte Slack-App mit fester App-ID. Dynamische Client-Registrierung wird nicht unterstützt, und nur Apps aus dem Slack Marketplace oder interne Apps können sich verbinden. Nutze für Agent-Native-Workflows den verwalteten Messaging-OAuth-Ablauf von Slack.",
  "mcpIntegrations.catalog.asana.description":
    "Asana-Aufgaben, -Projekte und Work-Graph-Daten durchsuchen und verwalten.",
  "mcpIntegrations.catalog.asana.useCase":
    "Aufgaben, Projekte, Portfolios, Planung, Arbeitslast",
  "mcpIntegrations.catalog.asana.setupNote":
    "Die Agent-Integration von Asana erfordert eine vorab registrierte OAuth-App und unterstützt keine dynamische Client-Registrierung. Konfiguriere vor dem Verbinden einen Asana-App-Client.",
  "mcpIntegrations.catalog.hubspot.description":
    "HubSpot-CRM-Datensätze über die Integration durchsuchen und aktualisieren.",
  "mcpIntegrations.catalog.hubspot.useCase":
    "CRM, Kontakte, Unternehmen, Deals, Tickets, Kundenanalysen",
  "mcpIntegrations.catalog.hubspot.setupNote":
    "Jede Person verbindet ihr eigenes HubSpot-Konto, nachdem ein Workspace-Owner die HubSpot MCP Auth App eingerichtet hat.",
  "mcpIntegrations.hubspot.setupTitle": "HubSpot MCP einrichten",
  "mcpIntegrations.hubspot.dialogDescription":
    "Ein Workspace-Owner richtet HubSpot MCP einmal ein. Danach verbindet jedes Mitglied das eigene Konto.",
  "mcpIntegrations.hubspot.workspaceSetupStatus":
    "Workspace-Einrichtung erforderlich",
  "mcpIntegrations.hubspot.setupChecking":
    "Workspace-Einrichtung wird geprüft…",
  "mcpIntegrations.hubspot.setupUnavailable":
    "Einrichtungsstatus nicht verfügbar",
  "mcpIntegrations.hubspot.setupUnavailableDescription":
    "Die OAuth-Einstellungen des Workspace konnten nicht geprüft werden. Bitte erneut versuchen.",
  "mcpIntegrations.hubspot.ownerSetupDescription":
    "Erstelle eine HubSpot MCP Auth App und füge ihre Client-ID und ihr Secret unter Agent-Native settings → API keys hinzu.",
  "mcpIntegrations.hubspot.memberSetupDescription":
    "Bitte einen Workspace-Owner, eine HubSpot MCP Auth App zu erstellen und Client-ID sowie Secret unter Agent-Native settings → API keys hinzuzufügen. Danach kannst du dein eigenes HubSpot-Konto verbinden.",
  "mcpIntegrations.hubspot.noWorkspaceDescription":
    "Tritt einem Workspace bei, bevor du HubSpot MCP verbindest.",
  "mcpIntegrations.hubspot.configureWorkspaceCredentials":
    "Workspace-Zugangsdaten hinzufügen",
  "mcpIntegrations.hubspot.refreshSetupStatus": "Erneut prüfen",
  "mcpIntegrations.hubspot.retrySetupStatus": "Erneut versuchen",
  "mcpIntegrations.catalog.pylon.description":
    "Pylon-Supportdaten durchsuchen und aktualisieren.",
  "mcpIntegrations.catalog.pylon.useCase":
    "Kundensupport, Issues, Accounts, Kontakte, Unterhaltungen",
  "mcpIntegrations.catalog.pylon.setupNote":
    "Aktiviere vor dem Verbinden den Pylon-MCP-Zugriff für die betreffenden Benutzer und schalte den MCP-Server in Pylon ein. Pylon erfordert einen Member- oder Admin-Platz und nutzt ausschließlich OAuth auf Benutzerebene.",
  "mcpIntegrations.catalog.intercom.description":
    "Unterhaltungen und Wissen aus dem Kundensupport durchsuchen.",
  "mcpIntegrations.catalog.intercom.useCase":
    "Kundensupport, Unterhaltungen, Kontakte, Help-Center-Inhalte",
  "mcpIntegrations.catalog.intercom.setupNote":
    "Die Intercom-Integration nutzt OAuth und ist für in den USA gehostete Workspaces verfügbar. Prüfe bei der Autorisierung die Region des Workspace und die angeforderten Berechtigungsbereiche.",
  "mcpIntegrations.catalog.monday.description":
    "Mit Boards, Elementen und Team-Workflows arbeiten.",
  "mcpIntegrations.catalog.monday.useCase":
    "Arbeitsmanagement, Boards, Projekte, Aufgaben, Teamabläufe",
  "mcpIntegrations.catalog.monday.setupNote":
    "Die monday.com-Integration nutzt OAuth über Streamable HTTP. Wähle bei der Autorisierung den Workspace und die Berechtigungen, die du teilen möchtest.",
  "mcpIntegrations.catalog.webflow.description":
    "Webflow-Sites und -Inhalte lesen und aktualisieren.",
  "mcpIntegrations.catalog.webflow.useCase":
    "Websites, CMS, Website-Inhalte, Veröffentlichung, Design-Workflows",
  "mcpIntegrations.catalog.webflow.setupNote":
    "Die Webflow-Integration nutzt OAuth. Für Designer-Funktionen wird bei der Autorisierung eventuell die Bridge App von Webflow installiert. Zugriff auf die Data API ist separat verfügbar.",
  "mcpIntegrations.catalog.paypal.description":
    "Mit PayPal-Zahlungen, -Rechnungen und Commerce-Daten arbeiten.",
  "mcpIntegrations.catalog.paypal.useCase":
    "Zahlungen, Rechnungen, Transaktionen, Händlerabläufe",
  "mcpIntegrations.catalog.paypal.setupNote":
    "PayPal stellt für seine Remote-Agent-Integration OAuth-Discovery und Anmeldung bereit. Agent-Native nutzt den derzeit aktiven /sse-Endpunkt. Prüfe vor der Autorisierung die Händlerberechtigungen.",
  "mcpIntegrations.catalog.box.description":
    "Dateien und Ordner in Box durchsuchen und verwalten.",
  "mcpIntegrations.catalog.box.useCase":
    "Dateien, Ordner, Unternehmensinhalte, Suche, Zusammenarbeit",
  "mcpIntegrations.catalog.box.setupNote":
    "Die Box-Integration ist in der Beta und muss von einem Administrator aktiviert werden. Eigene Clients benötigen außerdem Box Integration Credentials, eine Weiterleitungs-URI und freigegebene Berechtigungsbereiche.",
  "mcpIntegrations.catalog.builder.description":
    "Inhalte in Builder Publish und Hybrid Spaces durchsuchen.",
  "mcpIntegrations.catalog.builder.useCase":
    "Content-Modelle, Seiten, Einträge, Publish und Hybrid Spaces",
  "mcpIntegrations.catalog.builder.setupNote":
    "Builder CMS MCP nutzt OAuth mit dynamischer Client-Registrierung. Es verbindet sich nur mit Publish oder Hybrid Spaces, und beim Autorisieren wählst du den Space aus.",
  "mcpIntegrations.catalog.netlify.description":
    "Netlify-Sites und -Deployments untersuchen und betreiben.",
  "mcpIntegrations.catalog.netlify.useCase":
    "Sites, Deployments, Builds, Domains, Hosting-Betrieb",
  "mcpIntegrations.catalog.netlify.setupNote":
    "Netlify dokumentiert die Einrichtung einer Remote-Integration für unterstützte Clients. Prüfe die Site- und Teamberechtigungen, bevor du OAuth abschließt.",
  "mcpIntegrations.catalog.zapier.description":
    "Tools mit Tausenden App-Aktionen verbinden.",
  "mcpIntegrations.catalog.zapier.useCase":
    "Automatisierung, Workflows, App-Aktionen, dienstübergreifende Abläufe",
  "mcpIntegrations.catalog.zapier.setupNote":
    "Die Agent-Integration von Zapier nutzt für nicht gelistete Clients eine selbst erstellte Verbindung und ein Token. Erstelle die Verbindung in Zapier und füge dann das generierte Bearer-Token in das Header-Feld ein.",
  "mcpIntegrations.auth.none": "Keine Authentifizierung",
  "mcpIntegrations.auth.headers": "Header",
  "mcpIntegrations.auth.oauth": "OAuth",
  "mcpIntegrations.status.beta": "Beta",
  "mcpIntegrations.status.setupRequired": "Einrichtung beim Anbieter",
  "mcpIntegrations.status.clientRestricted": "Nur freigegebene Clients",
  "mcpIntegrations.status.verified": "Verifiziert",
  "mcpIntegrations.status.preflightOnly": "Nur Vorabprüfung",
  "mcpIntegrations.status.restricted": "Eingeschränkt",
  "connection.connecting": "Verbindung wird hergestellt…",
  "connection.notNow": "Nicht jetzt",
  "connection.failed": "Verbindung fehlgeschlagen",
  "connection.adminRequired":
    "Bitte wende dich an einen Workspace-Admin, um diesen Dienst zu verbinden.",
  "limit.account": "deines Kontos",
  "limit.descriptionAll":
    "Der Agent hat alle verfügbaren Schritte verwendet. Fahre in einem neuen Durchlauf fort oder erhöhe zuerst das Limit {{scope}}.",
  "limit.descriptionWithCount":
    "Der Agent hat {{formattedCount}} Schritte verwendet. Fahre in einem neuen Durchlauf fort oder erhöhe zuerst das Limit {{scope}}.",
  "limit.keepGoing": "Weiterarbeiten",
  "limit.maxSteps": "Maximale Schritte",
  "limit.namedOrganization": "der Organisation {{organization}}",
  "limit.organization": "der Organisation",
  "limit.ownerOnly":
    "Nur Eigentümer und Administratoren der Organisation können dieses Limit ändern.",
  "limit.reached": "Schrittlimit erreicht",
  "limit.saveAndContinue": "Speichern und weiterarbeiten",
  "message.actions": "Nachrichtenaktionen",
  "message.copyMessage": "Nachricht kopieren",
  "message.copyRequestId": "Anfrage-ID kopieren",
  "message.usage": "Verbrauch",
  "message.usageLoading": "Verbrauch wird geladen…",
  "message.usageUnavailable": "Verbrauch nicht verfügbar",
  "message.usageNotRecorded": "Verbrauch nicht erfasst",
  "message.usageIncomplete":
    "Ein Teil der Nutzung konnte nicht klassifiziert werden; die Summen sind ausgeblendet.",
  "message.usageReportedCost": "Kosten {{amount}}",
  "message.usageEstimatedCost": "Geschätzte Kosten {{amount}}",
  "message.usageBuilderCredits": "Verbrauchte Builder-Credits {{amount}}",
  "message.usageEstimatedBuilderCredits":
    "Geschätzte Builder-Credits {{amount}}",
  "message.usageMixedCost": "Gemeldete und geschätzte Kosten {{amount}}",
  "message.usageMixedBuilderCredits":
    "Gemeldete und geschätzte Builder-Credits {{amount}}",
  "message.requestIdUnavailable": "Anfrage-ID nicht verfügbar",
  "message.unavailable":
    "Die Nachricht ist in dieser Unterhaltung nicht mehr verfügbar.",
  "message.navigationUnavailable":
    "Die Unterhaltungsnavigation ist nicht verfügbar.",
  "message.edit": "Nachricht bearbeiten",
  "message.forkChat": "Chat abzweigen",
  "message.mobileInteractiveTitle": "Interaktive Inhalte",
  "message.mobileInteractiveDescription":
    "Diese interaktive Ansicht ist im Web-Chat verfügbar, aber noch nicht im nativen Chat.",
  "message.missingFinal":
    "Der Agent wurde gestoppt, ohne eine abschließende Nachricht zu senden. Bitte ihn, fortzufahren, oder versuche es erneut.",
  "message.messages": "Nachrichten",
  "message.nextBranch": "Nächster Zweig",
  "message.noRestoreRun":
    "Diese Nachricht enthält keinen wiederherstellbaren Durchlauf.",
  "message.previousBranch": "Vorheriger Zweig",
  "message.regenerate": "Antwort neu generieren",
  "message.restoreFailed": "Wiederherstellung fehlgeschlagen ({{status}}).",
  "message.restoreQuestion": "Bis hierher wiederherstellen?",
  "message.revertChanged": "Wird geändert",
  "message.revertAdded": "Kommt zurück",
  "message.revertRemoved": "Wird entfernt",
  "message.revertBoard": "Die Leinwand wird geändert",
  "message.revertSettings": "Die Design-Einstellungen werden geändert",
  "message.revertByAgent": "Vom Agenten bearbeitet",
  "message.revertByUser": "Manuell bearbeitet",
  "message.revertPreviewFailed": "Änderungen konnten nicht aufgelistet werden.",
  "message.revertQuestion":
    "Zu diesem Punkt zurückkehren? Änderungen danach gehen verloren.",
  "message.restoreRequestFailed": "Wiederherstellungsanfrage fehlgeschlagen.",
  "message.historyUnavailable":
    "Der Änderungsverlauf konnte nicht geladen werden.",
  "message.threadNotFound":
    "Dieser Chat-Thread ist nicht mehr verfügbar. Starte einen neuen Chat oder versuche es erneut, falls das unerwartet war.",
  "message.restoring": "Wird wiederhergestellt...",
  "message.revertHere": "Bis hierher zurücksetzen",
  "message.revertToBeginning": "Zum Anfang zurückkehren",
  "message.sentAt": "Gesendet {{time}}",
  "plan.act": "Ausführen",
  "plan.implement": "Umsetzen",
  "plan.ready": "Plan bereit",
  "plan.switchToAct": "Zum Ausführungsmodus wechseln",
  "queue.count": "{{count}} in der Warteschlange",
  "queue.label": "Wartende Nachrichten",
  "queue.followUp": "Folgenachricht senden...",
  "queue.followUpWithCount":
    "{{count}} in der Warteschlange – Folgenachricht senden...",
  "queue.remove": "Aus Warteschlange entfernen",
  "queue.sendNow": "Jetzt senden",
  "queue.sendNowHint":
    "Sendet diese Nachricht beim nächsten Schritt des Agenten",
  "queue.sendNext": "Als Nächstes senden",
  "queue.sendNextHint": "Nach Abschluss der aktuellen Antwort senden",
  "queue.moreActions": "Weitere Aktionen",
  "recovery.connectingBuilder": "Builder.io wird eingerichtet",
  "recovery.copyDebug": "Debug-Informationen kopieren",
  "recovery.copyFailed": "Kopieren fehlgeschlagen",
  "recovery.leaseLost":
    "Der Server konnte den Agentenlauf nicht mehr verfolgen. Der Lauf wurde gestoppt. Nicht gespeicherte Ausgaben fehlen möglicherweise.",
  "recovery.leaseAttachmentUnavailable":
    "Eine Datei aus der ursprünglichen Nachricht ist nicht verfügbar. Hänge sie an eine neue Nachricht an, um fortzufahren.",
  "recovery.continueUnavailable":
    "Dieser Lauf kann nicht mehr fortgesetzt werden. Sende eine Nachricht, um weiterzumachen.",
  "errorMessages.invalidAttachmentNamed":
    "Der Modellanbieter konnte {{name}} nicht lesen. Verwenden Sie für Bilder ein kleineres PNG, JPEG, GIF oder WebP; verwenden Sie für Dokumente ein unterstütztes Format oder fügen Sie den relevanten Text ein. Prüfen Sie bei einer URL, ob sie öffentlich zugänglich und noch gültig ist, und hängen Sie sie erneut an.",
  "recovery.resendVerificationEmail":
    "Bestätigungs-E-Mail für das App-Konto erneut senden",
  "recovery.sendingVerificationEmail": "Wird gesendet...",
  "recovery.verificationEmailRequested":
    "Bestätigungs-E-Mail angefordert. Prüfe Posteingang und Spam-Ordner.",
  "recovery.verificationEmailFailed":
    "Bestätigungs-E-Mail konnte nicht angefordert werden. Bitte versuche es erneut.",
  "recovery.retryWithoutAttachment": "Ohne Anhang erneut versuchen",
  "recovery.retryAttachmentUnavailable":
    "Diese Anfrage enthielt eine Datei, die sich nicht erneut senden lässt. Füge sie im Nachrichtenfeld erneut hinzu und versuche es noch einmal.",
  "recovery.deferredSubmissionFailed":
    "Diese Nachricht konnte nicht gesendet werden. Prüfe deine Verbindung oder Chat-Einstellungen und versuche es erneut.",
  "recovery.credentialRejected":
    "Der Modellanbieter hat die gespeicherten Zugangsdaten abgelehnt. Aktualisiere deine Builder.io-Verbindung oder den Anbieterschlüssel und versuche diese Nachricht erneut.",
  "codeRequired.builderAgentNotConnected":
    "Builder Cloud Agents sind nicht verbunden. Nutze Builder.io unter Setup, um diese gehostete Codeänderung auszuführen. Modellanbieter-Schlüssel funktionieren weiterhin für Chats und andere KI-Funktionen, autorisieren aber nicht den Builder Cloud Agent.",
  "recovery.diagnoseRetry": "Diagnostizieren und erneut versuchen",
  "recovery.forkDescription":
    "Diese Unterhaltung in einen separaten Chat abzweigen.",
  "recovery.forkFailed":
    "Dieser Chat konnte nicht abgezweigt werden. Versuche, einen neuen Chat zu starten.",
  "recovery.forking": "Chat wird abgezweigt...",
  "recovery.newChatHint":
    "Wenn derselbe Fehler erneut auftritt, starte eine neue Chatsitzung und fahre mit den bereits vorgenommenen Änderungen fort.",
  "recovery.peerEndpointBlocked": "Verbindung zum anderen Agenten blockiert",
  "recovery.peerEndpointBlockedHint":
    "Die Netzwerkrichtlinie blockiert die konfigurierte Adresse des anderen Agenten. Ein Workspace-Administrator kann die Verbindung prüfen.",
  "recovery.timeoutHistory": "Zeitüberschreitungsverlauf",
  "recovery.backgroundTimeout":
    "Der vorherige Hintergrundlauf des Agenten hat sein Zeitlimit vor dem Abschluss erreicht. Die Teilergebnisse wurden beibehalten; fahre fort oder versuche es erneut.",
  "recovery.noProgress":
    "Der vorherige Agentenlauf zeigte während der Wiederherstellung keinen sichtbaren Fortschritt mehr und wurde beendet, bevor er in einer Schleife weiterlaufen konnte.",
  "recovery.stuckTitle": "Dieser Chat scheint festzustecken.",
  "recovery.stuckNoProgress":
    "Kein Fortschritt. Der Agent hat möglicherweise ein Server-Timeout erreicht oder die Verbindung verloren.",
  "recovery.stuckWithDuration":
    "Seit {{seconds}} s kein Fortschritt. Der Agent hat möglicherweise ein Server-Timeout erreicht oder die Verbindung verloren.",
  "recovery.stuckRetrying": "Automatischer erneuter Versuch läuft.",
  "recovery.statusUnreadable":
    "Der Server ist nicht erreichbar, um diesen Chat zu prüfen. Er ist möglicherweise bereits fertig. Wir versuchen es weiter.",
  "recovery.statusMismatch":
    "Laut Server läuft dieser Chat nicht mehr. Lade neu, um das Ergebnis zu sehen.",
  "recovery.reload": "Neu laden",
  "recovery.statusCheckFailed":
    "Der Server war nicht erreichbar, um zu prüfen, ob der Agent noch arbeitet. Sende deine Nachricht erneut, um es noch einmal zu versuchen.",
  "recovery.streamEnded":
    "Der vorherige Agentenstream endete während der Wiederherstellung. Fahre fort oder versuche es erneut, um die Verbindung zum Lauf wiederherzustellen.",
  "recovery.reconnectBuilder": "Builder.io verwenden",
  "secrets.addCustomKeyNamed":
    "„{{name}}“ als benutzerdefinierten Schlüssel hinzufügen",
  "secrets.chooseKey": "Schlüssel auswählen",
  "secrets.customKey": "Benutzerdefinierter Schlüssel",
  "secrets.customKeyHint": "Beliebigen Schlüssel nach Namen hinzufügen",
  "secrets.emptyHint":
    "Füge einen Schlüssel hinzu, um deine eigenen Konten zu verwenden.",
  "secrets.emptyMore":
    "und {{count}} weitere unter Neu, oder füge einen beliebigen benutzerdefinierten Schlüssel hinzu",
  "secrets.emptyTitle": "Noch keine Schlüssel.",
  "secrets.figmaTokenMustBeToken":
    "Fügen Sie ein Figma-Zugriffstoken ein, keine Figma-Datei-URL.",
  "secrets.fromEnvironment":
    "Wird von der Bereitstellungsumgebung bereitgestellt.",
  "secrets.managedInVault":
    "Wird im Vault des Arbeitsbereichs verwaltet. Jede App in diesem Arbeitsbereich verwendet diesen Wert.",
  "secrets.openVault": "Vault öffnen",
  "secrets.managedByOwner": "Verwaltet in {{owner}}",
  "secrets.removeCredentials": "Zugangsdaten entfernen",
  "secrets.confirmRemove": "Entfernen",
  "secrets.sharedKeysKept":
    "Einige gemeinsame Schlüssel wurden nicht entfernt. Nur Workspace-Admins können sie entfernen.",
  "secrets.newKey": "Neu",
  "secrets.noKeysFound": "Keine Schlüssel gefunden.",
  "secrets.overridesVault":
    "Dieser persönliche Schlüssel überschreibt den Vault-Wert des Arbeitsbereichs. Entferne ihn, um den Vault-Schlüssel zu verwenden.",
  "secrets.overridesWorkspace":
    "Dieser persönliche Schlüssel überschreibt den Wert des Arbeitsbereichs. Entferne ihn, um den gemeinsamen Schlüssel zu verwenden.",
  "secrets.setForWorkspace": "Für alle in diesem Arbeitsbereich festgelegt.",
  "secrets.sourceEnvironment": "Umgebung",
  "secrets.sourceVault": "Vault",
  "secrets.sourceWorkspace": "Arbeitsbereich",
  "secrets.statusUnavailable": "Nicht verfügbar",
  "secrets.unreadable": "Nicht lesbar",
  "secrets.unreadableHelp":
    "Gespeichert, aber diese Bereitstellung kann es nicht entschlüsseln. Speichere es erneut oder entferne es.",
  "secrets.required": "Erforderlich",
  "secrets.searchKeys": "Schlüssel suchen...",
  "secrets.usePersonalKey":
    "Stattdessen einen persönlichen Schlüssel verwenden",
  "credentialChoice.useOrgs": "Den der Organisation verwenden",
  "credentialChoice.useMine": "Meinen verwenden",
  "credentialChoice.mineInUse":
    "Wird statt des Schlüssels der Organisation verwendet",
  "credentialChoice.orgsInUse":
    "Stattdessen wird der Schlüssel der Organisation verwendet",
  "credentialChoice.orgRowInUse":
    "Wird statt deines eigenen Schlüssels verwendet",
  "credentialChoice.orgRowMineInUse":
    "Stattdessen wird dein eigener Schlüssel verwendet",
  "credentialChoice.secretsOrgsInUse":
    "Dein persönlicher Schlüssel ist gespeichert, aber stattdessen wird der Wert des Arbeitsbereichs verwendet.",
  "credentialChoice.secretsMineInUse":
    "Dieser persönliche Schlüssel wird statt des Werts des Arbeitsbereichs verwendet.",
  "credentialChoice.secretsMineInUseVault":
    "Dieser persönliche Schlüssel wird statt des Vault-Werts des Arbeitsbereichs verwendet.",
  "credentialChoice.secretsOrgRequired":
    "Dein persönlicher Schlüssel ist gespeichert, aber die Admins deiner Organisation verlangen, dass alle den Wert des Arbeitsbereichs verwenden.",
  "credentialChoice.secretsOrgRequiredVault":
    "Dein persönlicher Schlüssel ist gespeichert, aber die Admins deiner Organisation verlangen, dass alle den Vault-Wert des Arbeitsbereichs verwenden.",
  "credentialChoice.switchFailed": "Schlüssel konnte nicht gewechselt werden",
  "secrets.testing": "Wird getestet…",
  "secrets.cannotCheckAlone":
    "Dieser Schlüssel lässt sich nicht einzeln prüfen",
  "selection.attached": "{{formattedCount}} Zeichen der Auswahl angehängt",
  "selection.clear": "Auswahlkontext entfernen",
  "setup.addKeyInSettings": "Einen Schlüssel in den Einstellungen hinzufügen",
  "setup.addKeyInSettingsDescription":
    "Für dein Konto oder deine Organisation.",
  "setup.setEnvironmentVariable": "Eine Umgebungsvariable festlegen",
  "setup.setEnvironmentVariableDescription":
    "Ein Anbieterschlüssel für alle in dieser App.",

  "setup.addOwnKeys": "Eigene Schlüssel hinzufügen",
  "setup.builderCredits":
    "Builder.io enthält kostenlose Credits. Alternativ kannst du deinen eigenen API-Schlüssel verwenden.",
  "setup.builderOrOwnKeys":
    "Verwende Builder.io (kostenlose Credits) oder füge eigene Anbieterschlüssel hinzu.",
  "setup.reconnectBuilder": "Builder.io erneut verbinden",
  "setup.connectAi": "KI verbinden",
  "setup.connectBuilder": "Builder.io verwenden",
  "setup.connectionsDescription":
    "Verwalte Setup-Status, Builder.io-Zugriff, App-Geheimnisse und Workspace-Verbindungen an einem zentralen Ort.",
  "setup.connectPlaceholder": "KI verbinden, um den Chat zu starten...",
  "setup.connectToChat": "KI für den Chat verbinden",
  "setup.connectToStart": "KI verbinden, um den Chat zu starten",
  "setup.modelListUnavailable": "Modelle konnten nicht geladen werden.",
  "setup.providerStatusUnavailable":
    "Es konnte nicht bestätigt werden, ob die KI bereit ist.",
  "agentNativeClips.meetingAsk.placeholder": "Frag einfach etwas",
  "agentNativeClips.meetingAsk.ariaLabel":
    "Stelle eine Frage zu diesem Meeting",
  "setup.connected": "Verbunden",
  "setup.connectedOrganization": "Verbunden – {{organization}}",
  "setup.connectedTo": "Mit {{organization}} verbunden",
  "setup.freeCredits":
    "Kostenlose Credits für LLM, Hosting und mehr – kein API-Schlüssel erforderlich",
  "setup.keyProvider": "API-Schlüsselanbieter",
  "setup.keySaveFailed": "Der Schlüssel konnte nicht gespeichert werden.",
  "setup.storedSecurely": "Wird sicher und nur für diese App gespeichert.",
  "status.resuming": "Wird fortgesetzt",
  "status.stillWorking": "Arbeitet weiter",
  "status.thinking": "Denkt nach",
  "status.working": "Arbeitet",
  "status.workingFor": "Arbeitet seit {{duration}}",
  "shell.chat": "Chat",
  "shell.loadingTerminal": "Terminal wird geladen...",
  "shell.toggleAgent": "Agent ein-/ausblenden",
  "status.contactingModel": "Modell wird kontaktiert",
  "status.starting": "{{activity}} wird gestartet...",
  "status.preparing": "{{activity}} wird vorbereitet...",
  "status.writing": "{{activity}} wird geschrieben...",
  "status.stillGenerating": "{{activity}} wird weiterhin generiert",
  "status.runningTool": "{{activity}} wird ausgeführt",
  "tabs.allChats": "Alle Chats",
  "tabs.closeTab": "Tab schließen",
  "tabs.main": "Hauptchat",
  "tabs.newChat": "Neuer Chat",
  "tabs.subAgent": "Unteragent...",
  "tool.askedAgent": "{{agent}} wurde gefragt",
  "tool.askingAgent": "{{agent}} wird gefragt...",
  "tool.elapsed": "{{duration}} vergangen",
  "tool.askingAgentFailed": "Fehler beim Fragen von {{agent}}",
  "tool.agentApprovalTitle": "{{agent}} braucht deine Genehmigung",
  "tool.agentApprovalReview": "In {{agent}} prüfen",
  "tool.agentApprovalReturn":
    "Genehmige es in {{agent}} und mach dann hier weiter.",
  "tool.agentApprovalContinueMessage":
    "Ich habe es in {{agent}} genehmigt. Bitte mach weiter.",
  "tool.failedWithoutDetails": "Keine Fehlerdetails verfügbar.",
  "tool.input": "Eingabe",
  "tool.inputWithLabel": "Eingabe – {{label}}",
  "tool.identifierHidden": "[Kennung ausgeblendet]",
  "tool.contentOmitted": "[Inhalt ausgelassen]",
  "tool.circularReference": "[Zirkuläre Referenz]",
  "tool.interrupted":
    "Die Ausgabe wurde vorzeitig unterbrochen. Der Vorgang kann abgeschlossen worden sein oder nicht. Prüfe dies vor einem erneuten Versuch.",
  "tool.longRunning":
    "Die Verarbeitung läuft noch. Große Aktualisierungen können ein bis zwei Minuten dauern.",
  "tool.ranTools": "{{count}} Werkzeuge ausgeführt",
  "tool.rawOutput": "Rohausgabe des Werkzeugaufrufs {{tool}}",
  "credentials.ranWith": "Ausgeführt mit {{sources}}",
  "credentials.ownedByUser": "dein {{credential}}",
  "credentials.ownedByOrg": "{{credential}} der Organisation",
  "credentials.providerMethod": "{{provider}} {{method}}",
  "credentials.method.oauth": "OAuth",
  "credentials.method.apiKey": "API-Schlüssel",
  "credentials.method.pat": "persönliches Zugriffstoken",
  "credentials.method.botToken": "Bot-Token",
  "credentials.method.basic": "Benutzername und Passwort",
  "credentials.method.serviceAccount": "Dienstkonto",
  "credentials.method.clientCredentials": "Client-Anmeldedaten",
  "credentials.method.oauthClient": "OAuth-App",
  "credentials.method.none": "keine Anmeldedaten",
  "credentials.scopeUser": "Deins",
  "credentials.scopeOrg": "Der Organisation",
  "tool.repeated": "{{count}}-mal wiederholt",
  "tool.result": "Ergebnis",
  "tool.subAgentTask": "Unteragenten-Aufgabe",
  "thinking.collapsed": "Eingeklappt",
  "thinking.display": "Gedankengang",
  "thinking.expanded": "Ausgeklappt",
  "thinking.hidden": "Ausgeblendet",
  "tool.thought": "Gedankengang",
  "tool.thoughtFor": "{{duration}} nachgedacht",
  "tool.viewOutput": "Ausgabe von {{tool}} anzeigen",
  "tool.worked": "Verarbeitet",
  "tool.workedFor": "{{duration}} verarbeitet",
  "widget.chart": "Diagramm",
  "widget.chartActions": "Diagrammaktionen",
  "widget.chartRowsOmitted":
    "Dieses Diagramm zeigt nur einen Teil der verfügbaren Zeilen.",
  "widget.dataSources": "Datenquellen",
  "widget.tableActions": "Tabellenaktionen",
  "widget.dataChart": "Datendiagramm",
  "widget.dataInsights": "Datenerkenntnisse",
  "widget.dataTable": "Datentabelle",
  "widget.downloadCsv": "CSV herunterladen",
  "widget.connectProvider": "{{provider}} verbinden",
  "widget.loadingToolResult": "Werkzeugergebnis wird geladen",
  "widget.actionOpen": "Öffnen",
  "widget.actionBestSharedTime": "Bester gemeinsamer Zeitpunkt",
  "widget.actionUseThisTime": "Diesen Zeitpunkt verwenden",
  "widget.actionReview": "Prüfen / bearbeiten",
  "widget.actionDraftSaved": "In Entwürfen gespeichert",
  "widget.actionScheduledEmail": "Geplante E-Mail",
  "widget.actionBookingLink": "Buchungslink",
  "widget.actionDurationMinutes": "{{count}} Min.",
  "widget.actionDraftSavedDetail": "In Entwürfen gespeichert · {{recipient}}",
  "widget.actionUndo": "Rückgängig",
  "widget.actionUndoing": "Wird rückgängig gemacht…",
  "widget.actionUndoFailed": "Rückgängig fehlgeschlagen",
  "widget.actionUndoUnknown": "Status unbekannt",
  "widget.actionChanges": "{{count}} Änderungen",
  "widget.actionChanges_one": "{{count}} Änderung",
  "widget.actionChanges_other": "{{count}} Änderungen",
  "widget.actionStatus.suggested": "Vorgeschlagen",
  "widget.actionStatus.created": "Erstellt",
  "widget.actionStatus.draft": "Entwurf",
  "widget.actionStatus.draftReview": "Wartet auf Prüfung",
  "widget.actionStatus.updated": "Aktualisiert",
  "widget.actionStatus.deleted": "Gelöscht",
  "widget.actionStatus.sent": "Gesendet",
  "widget.actionStatus.scheduled": "Geplant",
  "widget.actionStatus.enabled": "Aktiviert",
  "widget.actionStatus.disabled": "Deaktiviert",
  "widget.actionStatus.undone": "Rückgängig gemacht",
  "widget.preferenceAutomatic": "Automatisch",
  "widget.appearancePreset.default": "Standard",
  "widget.appearancePreset.warm": "Warm",
  "widget.appearancePreset.ocean": "Ozean",
  "widget.appearancePreset.forest": "Wald",
  "widget.appearancePreset.rose": "Rosa",
  "widget.appearancePreset.slate": "Schiefer",
  "widget.noRows": "Keine Zeilen",
  "widget.points": "{{formattedCount}} Datenpunkte",
  "widget.rows": "{{formattedCount}} Zeilen",
  "widget.sampled": "Stichprobe",
  "commands.clearShort": "Neuen Chat starten",
  "commands.newShort": "Neuen Chat starten",
  "composer.activeAppContext": "Aktiver App-Kontext",
  "composer.actMode": "Ausführungsmodus",
  "composer.add": "Hinzufügen...",
  "composer.addOwnKeys": "Eigene Schlüssel",
  "composer.assets.closePicker": "Bildauswahl schließen",
  "composer.assets.contextTitle": "Bild: {{title}}",
  "composer.assets.generatedImage": "Generiertes Bild",
  "composer.assets.generateImage": "Bild generieren",
  "composer.assets.invalidUrl":
    "Die konfigurierte Bildauswahl-URL ist ungültig.",
  "composer.assets.loadingPicker": "Assets-Auswahl wird geladen",
  "composer.assets.openPicker": "Assets-Bildauswahl öffnen",
  "composer.assets.openSecurely":
    "Öffne Assets in einem neuen Tab, um dich anzumelden und sicher ein Bild auszuwählen.",
  "composer.assets.pickerTitle": "Assets-Bildauswahl",
  "composer.auto": "Auto",
  "composer.builderModelCredits":
    "Kostenlose Credits für Claude, OpenAI und Gemini",
  "composer.chatGptSubscription": "ChatGPT-Abonnement",
  "composer.chatgptManageUsage": "Nutzung verwalten",
  "composer.chatgptPlanUsing": "ChatGPT-Plan wird verwendet",
  "composer.closePreview": "Vorschau schließen",
  "composer.configureProviderKeys":
    "Anthropic, OpenAI oder einen anderen Anbieter konfigurieren",
  "composer.connectAbove":
    "Verbinde oben einen KI-Anbieter, um fortzufahren...",
  "composer.connectBuilder": "Builder.io verwenden",
  "composer.connectKeys": "Schlüssel verbinden",
  "composer.connectAgent": "Agent verbinden",
  "composer.connectingBuilder": "Builder.io wird eingerichtet…",
  "composer.costHigher": "Höhere Kosten",
  "composer.costLower": "Niedrigere Kosten",
  "composer.costMedium": "Mittlere Kosten",
  "composer.createAutomation": "Automatisierung erstellen",
  "composer.createAutomationPrefix": "Automatisierung erstellen: ",
  "composer.createExtension": "Erweiterung erstellen",
  "composer.createExtensionPrefix": "Erweiterung erstellen: ",
  "composer.createSkill": "Skill erstellen",
  "composer.createSkillPrefix": "Skill erstellen: ",
  "composer.currentDraft": "Aktueller Entwurf",
  "composer.defaultModel": "Standardmodell",
  "composer.describeAutomation":
    "Beschreibe, was du automatisieren möchtest...",
  "composer.describeExtension":
    "Beschreibe die interaktive Erweiterung, die du erstellen möchtest...",
  "composer.describeSchedule": "Beschreibe, was wann passieren soll...",
  "composer.describeSkill":
    "Beschreibe den Skill, den du erstellen möchtest...",
  "composer.documentTooLarge":
    "„{{name}}“ ist {{size}} MB groß. {{label}} sind auf {{maxSize}} MB begrenzt, damit die Nachrichtengröße nicht überschritten wird. Verkleinere die Datei oder teile sie in kleinere Teile auf.",
  "composer.requestTooLarge":
    "Diese Nachricht und ihre Anhänge sind zu groß zum Senden. Entferne einen Anhang oder kürze die Nachricht.",
  "composer.file": "Datei",
  "composer.imageModel": "Bildmodell",
  "composer.imagePreview": "Bildvorschau",
  "composer.loadingModels": "Modelle laden",
  "composer.loadingModelsProgress": "Modelle werden geladen…",
  "composer.menu.createAutomation": "Automatisierung erstellen",
  "composer.menu.createAutomationDescription":
    "Eine Wenn-X-dann-Y-Regel einrichten",
  "composer.menu.createExtension": "Erweiterung erstellen",
  "composer.menu.createExtensionDescription":
    "Eine Mini-App-Erweiterung erstellen",
  "composer.menu.createSkill": "Skill erstellen",
  "composer.menu.createSkillDescription":
    "Dem Agenten eine neue Fähigkeit beibringen",
  "composer.menu.generateImage": "Bild generieren",
  "composer.menu.generateImageDescription": "Assets-Bildauswahl öffnen",
  "composer.integrations.connect": "Integration verbinden…",
  "composer.integrations.empty":
    "Für diese App sind keine Integrationen verfügbar.",
  "composer.integrations.loadFailed":
    "Integrationen konnten nicht geladen werden.",
  "composer.integrations.manage": "Integrationen verwalten…",
  "composer.menu.integrations": "Integrationen",
  "composer.menu.integrationsDescription":
    "Tools und Dienste mit dem Agenten verbinden",
  "composer.useIntegration": "{{integration}} verwenden",
  "composer.useIntegrationTools": "{{integration}}-Tools verwenden",
  "composer.menu.scheduleTask": "Aufgabe planen",
  "composer.menu.scheduleTaskDescription":
    "Etwas nach einem Zeitplan ausführen",
  "composer.menu.uploadFile": "Dateien und Bilder",
  "composer.menu.searchWorkspace": "Arbeitsbereich durchsuchen…",
  "composer.menu.references": "Referenzen",
  "composer.menu.referenceFile": "Datei referenzieren",
  "composer.menu.attachToMessage": "Kontext hinzufügen",
  "composer.menu.commands": "Befehle",
  "composer.menu.uploadFileDescription": "Bilder, PDFs, Text/Code, JSON, CSV",
  "composer.messageAgent": "Nachricht an den Agenten...",
  "composer.model": "Modell",
  "composer.needsApiKey": "benötigt einen API-Schlüssel",
  "composer.pageTitle": "Seitentitel",
  "composer.pastedImageError":
    "Das eingefügte Bild konnte nicht angehängt werden. Versuche es mit einem anderen Format.",
  "composer.pastedTextError":
    "Der eingefügte Text konnte nicht angehängt werden.",
  "composer.plan": "Plan",
  "composer.previewAttachment": "Vorschau {{name}}",
  "composer.reasoning": "Denkaufwand",
  "composer.reasoningEffort.auto": "Auto",
  "composer.reasoningEffort.high": "Hoch",
  "composer.reasoningEffort.low": "Niedrig",
  "composer.reasoningEffort.max": "Max",
  "composer.reasoningEffort.medium": "Mittel",
  "composer.reasoningEffort.minimal": "Minimal",
  "composer.reasoningEffort.none": "Kein",
  "composer.reasoningEffort.xhigh": "Extra hoch",
  "composer.removeContext": "Kontext {{name}} entfernen",
  "composer.removeReference": "Referenz {{name}} entfernen",
  "composer.route": "Route",
  "composer.scheduleTask": "Aufgabe planen",
  "composer.scheduleTaskPrefix": "Wiederkehrenden Auftrag erstellen: ",
  "composer.selectedReferences": "Ausgewählte Referenzen",
  "composer.sendMessage": "Nachricht senden",
  "composer.select": "Auswählen",
  "composer.selectContextFull":
    "Der Kontext ist voll. Entferne ein Element, bevor du ein weiteres auswählst.",
  "composer.selectContextTooLarge":
    "Dieses Objekt ist zu groß, um es als Kontext hinzuzufügen.",
  "composer.skill.added": "Skill „{{name}}“ hinzugefügt",
  "composer.skill.back": "Zurück",
  "composer.skill.content": "Inhalt",
  "composer.skill.createDescription":
    "Beschreibe einen Skill und lass den Agenten einen Entwurf erstellen",
  "composer.skill.createNew": "Neuen Skill erstellen",
  "composer.skill.name": "Skill-Name",
  "composer.skill.review": "Prüfe vor dem Speichern den Inhalt aus {{name}}.",
  "composer.skill.savedAt": "Gespeichert unter",
  "composer.skill.saveFailed": "Die Skilldatei konnte nicht gespeichert werden",
  "composer.skill.selectedFile": "die ausgewählte Datei",
  "composer.skill.uploadDescription": "Vorhandene SKILL.md-Datei importieren",
  "composer.skill.uploadFailedStatus": "Hochladen fehlgeschlagen ({{status}})",
  "composer.skill.uploadFile": "Skill-Datei hochladen",
  "composer.upload": "Hochladen",
  "composer.uploadFailed":
    "Die ausgewählte Datei konnte nicht hochgeladen werden.",
  "composer.imageTooLargeToAttach":
    '"{{name}}" ist {{size}} MB groß - Bilder über {{limit}} MB können nicht angehängt werden. Bitte verwende ein kleineres Bild.',
  "composer.imageTooManyPixelsToAttach":
    '"{{name}}" hat {{megapixels}} Megapixel - Bilder über {{limit}} Megapixel können nicht angehängt werden. Bitte verwende ein kleineres Bild.',
  "composer.fileTooLarge":
    "Diese Datei ist größer als das Upload-Limit von {{size}} MB.",
  "composer.sessionExpired":
    "Deine Sitzung ist abgelaufen. Melde dich erneut an und sende deine Nachricht dann noch einmal.",
  "composer.unsupportedFileType": "Dieser Dateityp wird nicht unterstützt.",
  "composer.uploadBuilderReconnect":
    "Deine Builder.io-Verbindung muss erneut hergestellt werden. Verbinde Builder in den Einstellungen erneut und versuche es dann noch einmal.",
  "composer.uploadUnavailable":
    "Datei-Uploads sind gerade nicht verfügbar. Versuche es gleich noch einmal.",
  "composer.uploadOffline":
    "Der Upload hat den Server nicht erreicht. Prüfe deine Verbindung und versuche es erneut.",
  "composer.submissionNotReady":
    "Der Chat ist noch nicht sendebereit. Warte einen Moment und sende dann erneut.",
  "composer.submissionScopeChanged":
    "Dieser Chat hat sich geändert, bevor deine Nachricht gesendet wurde. Sende sie erneut.",
  "composer.attachmentNotSaved": "Nicht mit diesem Chat gespeichert",
  "composer.useAttachedContext": "Verwende den angehängten Kontext.",
  "mentions.commands": "Befehle",
  "mentions.learnMore": "Mehr erfahren",
  "mentions.noResults": "Keine Ergebnisse gefunden",
  "mentions.noSkills": "Keine Skills verfügbar",
  "mentions.skillsLoadFailed":
    "Skills konnten nicht geladen werden. Schließe das Menü und öffne es erneut, um es noch einmal zu versuchen.",
  "mentions.sections.agents": "Agenten",
  "mentions.sections.connectedAgents": "Verbundene Agenten",
  "mentions.sections.files": "Dateien",
  "mentions.sections.other": "Andere",
  "mentions.keyHintClose": "esc schließen",
  "mentions.keyHintMove": "↑↓ bewegen",
  "mentions.keyHintPick": "↵ markieren",
  "mentions.skills": "Skills",
  "mentions.typeToSearch": "Zum Suchen eingeben...",
  "pastedText.characters": "{{formattedCount}} Zeichen",
  "pastedText.characters_one": "{{formattedCount}} Zeichen",
  "pastedText.characters_other": "{{formattedCount}} Zeichen",
  "pastedText.lines": "{{formattedCount}} Zeilen",
  "pastedText.lines_one": "{{formattedCount}} Zeile",
  "pastedText.lines_other": "{{formattedCount}} Zeilen",
  "pastedText.preview": "Vorschau des eingefügten Texts",
  "pastedText.remove": "Eingefügten Text entfernen",
  "pastedText.title": "Eingefügter Text",
  "voice.dictation.start": "Diktieren ({{shortcut}})",
  "voice.dictation.startPlain": "Diktieren",
  "voice.dictation.stopRecording": "Aufnahme beenden",
  "voice.dictation.transcribing": "Wird transkribiert…",
  "voiceMode.errors.channelDisconnected":
    "Der Echtzeit-Sprachsteuerungskanal ist nicht verbunden.",
  "voiceMode.errors.connectionFailed":
    "Die Echtzeit-Sprachverbindung ist fehlgeschlagen.",
  "voiceMode.errors.connectionTimedOut":
    "Bei der Echtzeit-Sprachverbindung ist eine Zeitüberschreitung aufgetreten.",
  "voiceMode.errors.offerFailed":
    "Der Browser konnte kein Audioangebot erstellen.",
  "voiceMode.errors.responseFailed":
    "OpenAI konnte die Sprachantwort nicht abschließen.",
  "voiceMode.errors.sessionFailed":
    "Bei der Echtzeit-Sprachsitzung ist ein Fehler aufgetreten.",
  "voiceMode.errors.unsupported":
    "Dieser Browser unterstützt keine Echtzeit-Sprachgespräche.",
  "voiceMode.settings.autoLanguage": "Auto",
  "voiceMode.settings.defaultMicrophone": "Systemstandard",
  "voiceMode.settings.intelligence": "Intelligenz",
  "voiceMode.settings.intelligenceLevels.balanced": "Ausgewogen",
  "voiceMode.settings.intelligenceLevels.deep": "Tief",
  "voiceMode.settings.intelligenceLevels.instant": "Sofort",
  "voiceMode.settings.language": "Sprache",
  "voiceMode.settings.languages.de": "Deutsch",
  "voiceMode.settings.languages.en": "Englisch",
  "voiceMode.settings.languages.es": "Spanisch",
  "voiceMode.settings.languages.fr": "Französisch",
  "voiceMode.settings.languages.it": "Italienisch",
  "voiceMode.settings.languages.ja": "Japanisch",
  "voiceMode.settings.languages.ko": "Koreanisch",
  "voiceMode.settings.languages.pt": "Portugiesisch",
  "voiceMode.settings.languages.zh": "Chinesisch",
  "voiceMode.settings.microphone": "Mikrofon",
  "voiceMode.settings.microphoneNumber": "Mikrofon {{number}}",
  "voiceMode.settings.microphoneSwitchFailed":
    "Das Mikrofon konnte nicht gewechselt werden. Dein aktuelles Mikrofon bleibt aktiv.",
  "voiceMode.settings.voiceChangePending":
    "Die neue Stimme wird beim nächsten Start des Sprachmodus verwendet.",
  "voiceMode.settings.voiceDescriptions.alloy": "Ausgewogen und neutral",
  "voiceMode.settings.voiceDescriptions.ash": "Geschmeidig und selbstbewusst",
  "voiceMode.settings.voiceDescriptions.ballad": "Warm und ausdrucksstark",
  "voiceMode.settings.voiceDescriptions.cedar": "Klar und geerdet",
  "voiceMode.settings.voiceDescriptions.coral": "Freundlich und lebendig",
  "voiceMode.settings.voiceDescriptions.echo": "Klar und direkt",
  "voiceMode.settings.voiceDescriptions.marin": "Warm und natürlich",
  "voiceMode.settings.voiceDescriptions.sage": "Ruhig und nachdenklich",
  "voiceMode.settings.voiceDescriptions.shimmer": "Leicht und fröhlich",
  "voiceMode.settings.voiceDescriptions.verse": "Ausdrucksstark und vielseitig",
  "voiceMode.settings.voiceStyle": "Stimmstil",
  "transcription.builderCtaDescription":
    "Nutze Builder.io für hochwertigere Transkription mit kostenlosen Credits und ohne API-Schlüssel.",
  "voiceMode.googleRealtimeDescription":
    "Google-Zugangsdaten sind eingerichtet. Nutze Builder.io (kostenloser Tarif verfügbar), um die verwaltete Echtzeitsitzung zu erstellen.",
  "voiceMode.serviceAccountRealtimeDescription":
    "Die JSON-Datei des Dienstkontos ist eingerichtet. Nutze Builder.io (kostenloser Tarif verfügbar), um die verwaltete Echtzeit-WebSocket-Sitzung zu erstellen.",
  "voiceMode.builderGeminiDescription":
    "Nutze Builder.io für Gemini-Flash-Lite-Transkription und Luna-Textkorrektur. Kein Google-Schlüssel erforderlich.",
  "voiceMode.start": "Sprachchat starten",
  "voiceMode.status.connecting": "Verbindung wird hergestellt",
  "voiceMode.status.ending": "Sprachmodus beenden",
  "voiceMode.status.error": "Der Sprachmodus erfordert Aufmerksamkeit",
  "voiceMode.status.listening": "Hört zu",
  "voiceMode.status.speaking": "Spricht",
  "voiceMode.status.working": "Arbeitet",
  "voiceMode.voiceSettings": "Stimmeinstellungen",
  "duration.hourShort": "h",
  "duration.minuteShort": "min",
  "duration.secondShort": "s",
  "limit.descriptionWithCount_one":
    "Der Agent hat {{formattedCount}} Schritt verwendet. Fahre in einem neuen Durchlauf fort oder erhöhe zuerst das Limit {{scope}}.",
  "limit.descriptionWithCount_other":
    "Der Agent hat {{formattedCount}} Schritte verwendet. Fahre in einem neuen Durchlauf fort oder erhöhe zuerst das Limit {{scope}}.",
  "selection.attached_one": "{{formattedCount}} Zeichen der Auswahl angehängt",
  "selection.attached_other":
    "{{formattedCount}} Zeichen der Auswahl angehängt",
  "tool.ranTools_one": "{{count}} Tool ausgeführt",
  "tool.ranTools_other": "{{count}} Tools ausgeführt",
  "widget.points_one": "{{formattedCount}} Punkt",
  "widget.points_other": "{{formattedCount}} Punkte",
  "widget.rows_one": "{{formattedCount}} Zeile",
  "widget.rows_other": "{{formattedCount}} Zeilen",
  "errorMessages.agentConnection":
    "Die Verbindung zum Agenten wurde unterbrochen. Prüfe deine Verbindung und versuche es erneut.",
  "errorMessages.attachmentPasswordProtected":
    "Diese PDF-Datei ist passwortgeschützt und kann nicht gelesen werden. Entferne den Passwortschutz oder füge den relevanten Text ein und versuche es erneut.",
  "errorMessages.builderAuthentication":
    "Builder hat die verbundenen Zugangsdaten abgelehnt. Nutze Builder.io noch einmal in den Einstellungen und versuche es erneut.",
  "errorMessages.builderModelUnauthorized":
    "Der Anbieter hinter diesem Modell hat die Anfrage abgelehnt. Wähle ein anderes Modell und versuche es erneut.",
  "errorMessages.errorPrefix": "Fehler: {{message}}",
  "errorMessages.gatewayInternalError":
    "Das Modell-Gateway hat einen internen Fehler ausgelöst, bevor der Agent antworten konnte. Versuchen Sie es in einem Moment erneut und geben Sie die untenstehende Fehler-ID an, wenn es weiterhin auftritt.",
  "errorMessages.modelRefusal":
    "Bei dieser Anfrage kann ich nicht helfen. Bei einer anderen Frage helfe ich dir gern.",
  "errorMessages.gatewayNoDetails":
    "Das Modell-Gateway hat keine Fehlerdetails zurückgegeben und der Chat konnte nicht fortgesetzt werden. Warte einen Moment und versuche es erneut. Falls das Problem bestehen bleibt, starte einen neuen Chat.",
  "errorMessages.creditsLimitReached": "Du hast dein KI-Credit-Limit erreicht.",
  "errorMessages.inactivityTimeout":
    "Die Verbindung zum Agenten wurde wegen Zeitüberschreitung beendet, bevor er fertig war. Du kannst mit dem Teilergebnis fortfahren oder es erneut versuchen.",
  "errorMessages.invalidToolSchema":
    "Ein Tool-Schema war ungültig. Deshalb hat das Modell die Anfrage abgelehnt, bevor sie gestartet wurde. Das ungültige Tool kann übersprungen und die Anfrage erneut gesendet werden.",
  "errorMessages.malformedRequest":
    "Der Modellanbieter hat diese Anfrage als fehlerhaft abgelehnt, daher wurde sie nicht wiederholt. Versuchen Sie es erneut oder starten Sie einen neuen Chat, wenn das Problem weiterhin auftritt.",
  "errorMessages.requestNotRead":
    "Das Modell konnte diese Anfrage nicht lesen, weil sie zu groß oder zu komplex war, zum Beispiel wegen zu vieler Tools, daher wurde sie nicht wiederholt. Starten Sie einen neuen Chat oder wählen Sie ein anderes Modell.",
  "errorMessages.requestTooLarge":
    "Diese Anfrage überschritt das Größenlimit des Servers (HTTP 413). Starte einen neuen Chat oder entferne große Anhänge oder Referenzen und versuche es erneut.",
  "errorMessages.capabilityUnavailable":
    "Deine Nachricht konnte gerade nicht gesendet werden. Bitte versuche es gleich noch einmal.",
  "errorMessages.capabilityUnsupported":
    "Diese App kann deinen gespeicherten Prompt noch nicht sicher erneut senden. Aktualisiere die App und versuche es erneut.",
  "errorMessages.runInterrupted": "Der Agent hat vor dem Abschluss aufgehört.",
  "errorMessages.runFailed": "Der Agent-Lauf ist fehlgeschlagen.",
  "errorMessages.writeOutcomeUnknown":
    "Ich habe die Schreibaktion angehalten, weil ein früherer Versuch möglicherweise bereits Änderungen gespeichert hat und ich das Ergebnis nicht bestätigen konnte. Prüfe vor einem erneuten Versuch, was gespeichert wurde.",
  "errorMessages.runUnverified":
    "Dieser Chat hat den Agenten aus den Augen verloren; er läuft möglicherweise noch. Laden Sie neu, um den Fortschritt zu sehen.",
  "errorMessages.credentialStoreLookupFailed":
    "Gespeicherte Verbindungen konnten nicht gelesen werden. Stelle die Verbindung neu her, wenn das Problem weiterhin besteht.",
  "errorMessages.runSignedOut":
    "Sie sind abgemeldet, daher kann dieser Chat dem Agenten nicht folgen. Melden Sie sich erneut an und laden Sie dann neu.",
  "errorMessages.malformedRequestAttachment":
    "Das Modell hat eine angehängte Datei abgelehnt, daher wurde diese Nachricht nie gesendet. Entfernen Sie den Anhang und versuchen Sie es erneut – eine PDF-, eine reine Textdatei oder ein JPEG-, PNG-, GIF- oder WebP-Bild wird direkt gelesen; andere Formate müssen hochgeladen und verlinkt werden.",
  "errorMessages.invalidAttachment":
    "Der Modellanbieter konnte diesen Anhang nicht lesen. Verwenden Sie für Bilder ein kleineres PNG, JPEG, GIF oder WebP; verwenden Sie für Dokumente ein unterstütztes Format oder fügen Sie den relevanten Text ein. Prüfen Sie bei einer URL, ob sie öffentlich zugänglich und noch gültig ist, und hängen Sie sie erneut an.",
  "errorMessages.noProviderConnected":
    "Es ist kein LLM-Anbieter verbunden. Öffne Einstellungen > Agent > Modell und verbinde dann Builder.io oder füge einen Anbieterschlüssel hinzu.",
  "errorMessages.openBuilderSpaceSettings":
    "Builder-Space-Einstellungen öffnen",
  "errorMessages.providerAuthentication":
    "Der Modellanbieter hat den gespeicherten API-Schlüssel abgelehnt. Aktualisiere ihn unter Einstellungen → Integrationen → API-Schlüssel und versuche es erneut.",
  "errorMessages.providerConfiguration":
    "Dieses Modell kann mit den aktuellen Einstellungen keine Tools verwenden. Wechsle in den Einstellungen das Modell und versuche es erneut.",
  "errorMessages.providerHtml":
    "Der Anbieter hat eine HTML-Fehlerseite zurückgegeben.",
  "errorMessages.providerNetwork":
    "Der Modellanbieter konnte nicht erreicht werden. Prüfe deine Verbindung und versuche es erneut.",
  "errorMessages.emailVerificationRequired":
    "Verifiziere eine geeignete E-Mail-Adresse beim verbundenen KI-Anbieterkonto oder -Space und versuche es dann erneut.",
  "errorMessages.providerRateLimit":
    "Der Modellanbieter begrenzt diesen Chat derzeit. Warte einen Moment und versuche es dann erneut.",
  "errorMessages.providerTransientRejection":
    "Der KI-Anbieter hat diese Anfrage vorübergehend abgelehnt. Das behebt sich meist innerhalb einer Minute – versuche es erneut.",
  "errorMessages.startNewChat": "Neuen Chat starten",
  "errorMessages.outOfCreditsUntil":
    "Du hast bis {{time}} keine Credits mehr. Nachrichten an den Agenten brauchen Credits.",
  "errorMessages.workspaceOutOfCreditsUntil":
    "Dein Workspace hat bis {{time}} keine Credits mehr. Der Agent braucht Credits, um zu antworten.",
  "errorMessages.addCreditsInBuilder": "Credits bei Builder hinzufügen",
  "feedback.inaccurate": "Ungenau",
  "feedback.keyboardHint": "{{shortcut}} Enter zum Senden",
  "feedback.notHelpful": "Nicht hilfreich",
  "feedback.placeholder": "Sag uns, was schiefgelaufen ist...",
  "feedback.submit": "Senden",
  "feedback.submitted": "Feedback gesendet",
  "feedback.thumbsDown": "Daumen runter",
  "feedback.thumbsUp": "Daumen hoch",
  "feedback.tooSlow": "Zu langsam",
  "feedback.reasonMisread": "Meine Anfrage missverstanden",
  "feedback.reasonNotDone": "Als erledigt gemeldet, war es aber nicht",
  "feedback.reasonWrongNumbers": "Falsche Zahlen",
  "feedback.copyDetails": "Details kopieren",
  "feedback.whatWentWrong": "Was ist schiefgelaufen?",
  "feedback.wrongTool": "Falsches Tool",
  "contextMeter.ariaLabel":
    "Kontext {{percent}} %, {{totalTokens}}{{breakdown}}. Kontextanalyse öffnen.",
  "contextMeter.breakdown":
    " gesamt: {{systemTokens}} System + {{conversationTokens}} Unterhaltung",
  "contextMeter.summary": "Kontext {{percent}}% · {{totalTokens}}",
  "contextMeter.summaryBreakdown":
    " ({{systemTokens}} System + {{conversationTokens}} Unterhaltung)",
  "contextXray.advisory": "Hinweis",
  "contextXray.conversation": "{{count}} Unterhaltung",
  "contextXray.currentStatus": "Aktueller Status",
  "contextXray.estimated": "geschätzt",
  "contextXray.estimatedPrefix": " geschätzt",
  "contextXray.estimatedSuffix": " · geschätzt",
  "contextXray.evict": "Auslagern",
  "contextXray.evicted": "{{count}} ausgelagert",
  "contextXray.evictSegment": "Segment auslagern",
  "contextXray.framework": "Framework",
  "contextXray.free": "{{count}} frei",
  "contextXray.governance.inherited": "Geerbt",
  "contextXray.governance.required": "Erforderlich",
  "contextXray.governance.user": "Dein Kontext",
  "contextXray.groups.conversation": "Unterhaltung",
  "contextXray.groups.evicted": "Ausgelagert",
  "contextXray.groups.filesRead": "Gelesene Dateien",
  "contextXray.groups.pinned": "Angeheftet",
  "contextXray.groups.taskInstructions": "Aufgabe und Anweisungen",
  "contextXray.groups.thinking": "Gedankengang",
  "contextXray.groups.toolResults": "Tool-Ergebnisse",
  "contextXray.inspect": "{{name}} untersuchen",
  "contextXray.list": "Liste",
  "contextXray.loading": "Kontext wird geladen...",
  "contextXray.map": "Übersicht",
  "contextXray.messageIndex": "Nachrichtenindex",
  "contextXray.noActiveSegments": "Keine aktiven Segmente",
  "contextXray.panelTitle": "Kontext-Röntgen",
  "contextXray.partIndex": "Teileindex",
  "contextXray.pin": "Anheften",
  "contextXray.pinned": "{{count}} angeheftet",
  "contextXray.pinSegment": "Segment anheften",
  "contextXray.protectedDescription":
    "Dieses Segment gehört zum aktiven Durchlauf und kann noch nicht ausgelagert werden.",
  "contextXray.protectedDuringTurn": "Während des aktiven Durchlaufs geschützt",
  "contextXray.recordEvictionIntent": "Auslagerung vormerken",
  "contextXray.restore": "Wiederherstellen",
  "contextXray.restoreSegment": "Segment wiederherstellen",
  "contextXray.segment": "Segment",
  "contextXray.showList": "Kontextliste anzeigen",
  "contextXray.showMap": "Kontextkarte anzeigen",
  "contextXray.status.active": "Aktiv",
  "contextXray.status.evicted": "Ausgelagert",
  "contextXray.status.pinned": "Angeheftet",
  "contextXray.status.protected": "Geschützt",
  "contextXray.status.summarized": "Zusammengefasst",
  "contextXray.system": "{{count}} System",
  "contextXray.systemOrdered": "System · sortiert, nicht auslagerbar",
  "contextXray.tokens": "Token",
  "contextXray.tokensShare": "Token · {{share}}%",
  "contextXray.unpin": "Nicht mehr anheften",
  "contextXray.unpinSegment": "Segment lösen",
  "accessGate.deniedTitle": "Du hast keinen Zugriff",
  "accessGate.deniedDescription": "Bitte den Eigentümer, es mit dir zu teilen.",
  "accessGate.missingTitle": "Das gibt es nicht",
  "accessGate.missingDescription":
    "Der Link ist vielleicht falsch, oder es wurde gelöscht.",
  "accessGate.trashedTitle": "Das liegt im Papierkorb",
  "accessGate.trashedDescription":
    "Stelle es wieder her, um es erneut zu öffnen.",
  "accessGate.signedOutTitle": "Melde dich an, um fortzufahren",
  "accessGate.signedOutDescription":
    "Melde dich mit einem Konto an, das Zugriff hat.",
  "accessGate.signIn": "Anmelden",
  "accessGate.signedInAs": "Du bist als {{email}} angemeldet",
  "accessGate.switchAccount": "Konto wechseln",
  "accessGate.requestDescription":
    "Fordere Zugriff an, und der Eigentümer wird benachrichtigt.",
  "accessGate.requestSent":
    "Anfrage gesendet. Der Eigentümer wurde benachrichtigt.",
  "accessGate.requestAccess": "Zugriff anfordern",
  "accessGate.requestNoteLabel": "Notiz (optional)",
  "accessGate.requestNotePlaceholder": "Notiz für den Eigentümer hinzufügen",
  "accessGate.sendRequest": "Anfrage senden",
  "accessGate.cancel": "Abbrechen",
  "accessGate.requestRateLimited":
    "Gerade zu viele Anfragen. Versuche es später erneut.",
  "accessGate.requestFailed":
    "Deine Anfrage konnte nicht gesendet werden. Versuche es erneut.",
  "accessGate.signedOutRequestDescription":
    "Melde dich an, um Zugriff anzufordern.",
  "accessRequest.title": "{{name}} bittet um Zugriff",
  "accessRequest.approvedTitle": "Zugriff gewährt",
  "accessRequest.declinedTitle": "Anfrage abgelehnt",
  "accessRequest.allow": "Zulassen",
  "accessRequest.decline": "Ablehnen",
  "accessRequest.unavailableTitle": "Du kannst diese Anfrage nicht prüfen",
  "accessRequest.unavailableDescription":
    "Sie wurde möglicherweise zurückgezogen, oder dieses Konto kann den Zugriff nicht verwalten.",
  "accessRequest.loadFailed": "Diese Anfrage konnte nicht geladen werden.",
  "accessRequest.retry": "Erneut versuchen",
  "accessRequest.decisionFailed":
    "Deine Entscheidung konnte nicht gespeichert werden. Versuche es erneut.",
  "accessRequest.stale":
    "Jemand hat diese Anfrage bereits bearbeitet, oder sie wurde geändert.",
  "share.accessRequests": "Zugriffsanfragen",
  "share.accessRequestsLoadFailed":
    "Zugriffsanfragen konnten nicht geladen werden.",
  "share.accessRequestsNewest":
    "Die {{count}} neuesten Anfragen werden angezeigt.",
  "accessRequest.emailFailed":
    "{{name}} hat Zugriff, aber wir konnten keine E-Mail senden.",
  "share.allowRequestFrom": "{{name}} zulassen",
  "share.declineRequestFrom": "{{name}} ablehnen",
  "share.add": "Hinzufügen",
  "share.addPeopleEmail": "Personen per E-Mail hinzufügen",
  "share.addPeopleOrganization": "Personen aus deiner Organisation hinzufügen",
  "share.admin": "Admin",
  "share.adminDescription": "Kann den Zugriff bearbeiten und verwalten",
  "share.commenter": "Kommentator",
  "share.commenterDescription": "Kann ansehen und Kommentare hinzufügen",
  "share.advanced": "Erweitert",
  "share.advancedAccess": "Erweiterter Zugriff",
  "share.advancedDescription":
    "Lege fest, wie der Organisationszugriff in der Suche angezeigt wird.",
  "share.copied": "Kopiert",
  "share.copy": "Kopieren",
  "share.shareWithAgents": "Mit Agenten teilen",
  "share.agentContext": "Agenten-Kontextlink",
  "share.agentContextDescription":
    "Schreibgeschützter Kontext für einen externen Agenten.",
  "share.preparingAgentLink": "Agentenlink wird vorbereitet...",
  "share.agentLinkUnavailable": "Der Agentenlink konnte nicht erstellt werden.",
  "share.retryAgentLink": "Erneut versuchen",
  "share.editor": "Editor",
  "share.editorDescription": "Kann bearbeiten",
  "share.generalAccess": "Allgemeiner Zugriff",
  "share.hideInSearch": "In der Suche verstecken",
  "share.linkCanStillOpen":
    "Personen mit dem Link können dies weiterhin öffnen.",
  "share.loading": "Laden...",
  "share.loadMore": "Mehr laden",
  "share.loadFailed": "Freigabeeinstellungen konnten nicht geladen werden.",
  "share.loadPeopleFailed": "Es konnten keine Personen geladen werden.",
  "share.noAccess": "Noch hat niemand Zugriff.",
  "share.noMatches": "Keine Übereinstimmungen.",
  "share.noPeopleFound": "Keine Personen gefunden.",
  "share.notifyPeople": "Personen benachrichtigen",
  "share.message": "Nachricht",
  "share.addMessage": "Nachricht hinzufügen",
  "share.hideMessage": "Nachricht ausblenden",
  "share.messagePlaceholder": "Kurze Notiz hinzufügen (optional)",
  "share.organization": "Organisation",
  "share.organizationDescription":
    "Alle in deiner Organisation können es ansehen",
  "share.owner": "Eigentümer",
  "share.peopleWithAccess": "Personen mit Zugriff",
  "share.canView": "Kann ansehen",
  "share.canComment": "Kann kommentieren",
  "share.canEdit": "Kann bearbeiten",
  "share.canManageAccess": "Kann Zugriff verwalten",
  "share.onlyPeopleInvited": "Nur eingeladene Personen",
  "share.anyoneInOrganization": "Alle in Ihrer Organisation",
  "share.anyoneAtOrganization": "Alle bei {{organization}}",
  "share.anyoneWithLink": "Alle mit dem Link",
  "share.invite": "Einladen",
  "share.addPeopleOrAgents": "Personen oder Agents hinzufügen",
  "share.you": "Sie",
  "share.agentBadge": "Agent",
  "share.removeAccess": "Zugriff entfernen",
  "share.loadAgentsFailed": "Agents konnten nicht geladen werden.",
  "share.namesUnavailable":
    "Namen konnten nicht geladen werden, daher werden E-Mail-Adressen angezeigt.",
  "share.copyLink": "Link kopieren",
  "share.copyLinkFailed": "Der Link konnte nicht kopiert werden.",
  "share.sendTo": "Senden an",
  "share.openInClaude": "In Claude öffnen",
  "share.openInClaudeCode": "In Claude Code öffnen",
  "share.openInCodex": "In Codex öffnen",
  "share.copyAgentPrompt": "Agent-Prompt kopieren",
  "share.copyAgentLink": "Agent-Link kopieren",
  "share.copyAgentLinkFailed": "Der Agent-Link konnte nicht kopiert werden.",
  "share.copiedAgentLink": "Agent-Link kopiert",
  "share.retryAgentLinkItem": "Agent-Link erneut versuchen",
  "share.mcpServerSettings": "MCP-Servereinstellungen",
  "share.copiedAgentPrompt": "Agent-Prompt kopiert",
  "share.copyAgentPromptFailed":
    "Der Agent-Prompt konnte nicht kopiert werden.",
  "share.agentReadPrompt":
    'Lies dieses Element ({{label}}): {{url}}\n\nNutze eine verfügbare MCP-Verbindung für {{mcpUrl}}, um {{actions}} mit {{idParam}} "{{id}}" aufzurufen. Verwende die bestehenden Berechtigungen meines Kontos.\n\nWenn diese Verbindung fehlt oder abgemeldet ist, bitte mich, sie zu verbinden und mich anzumelden: {{connectUrl}}. Versuche es nach meiner Bestätigung erneut. Wenn der Zugriff verweigert wird, sag es mir.',
  "share.private": "Privat",
  "share.privateDescription": "Nur Personen mit Zugriff können es ansehen",
  "share.public": "Öffentlich",
  "share.publicDescription": "Alle mit dem Link können es ansehen",
  "share.remove": "Entfernen",
  "share.removeInvitee": "{{email}} entfernen",
  "share.role": "Rolle",
  "share.searching": "Wird gesucht...",
  "share.share": "Teilen",
  "share.shareLink": "Link teilen",
  "share.shareOptions": "Freigabeoptionen",
  "share.titleWithResource": "„{{title}}“ teilen",
  "share.titleWithType": "{{type}} teilen",
  "share.triggerWithVisibility": "Teilen ({{visibility}})",
  "share.unknownPerson": "Unbekannte Person",
  "share.viewer": "Betrachter",
  "share.viewerDescription": "Kann ansehen",
  "share.userGroup": "Benutzergruppe",
  "share.ownedByAnyone": "Beliebiger Eigentümer",
  "share.ownedByMe": "Mir gehörend",
  "share.sharedWithMe": "Mit mir geteilt",
  "share.confirmOrganizationTitle": "Mit deiner Organisation teilen?",
  "share.confirmOrganizationTitleNamed": "Mit {{organization}} teilen?",
  "share.confirmOrganizationDescription":
    "Alle Personen in deiner Organisation, auch neue Mitglieder, können dies öffnen und alles darin sehen, einschließlich Nachrichten, Dateien und anderer Inhalte. Du kannst das später ändern.",
  "share.confirmOrganizationDescriptionNamed":
    "Alle Personen in {{organization}}, auch neue Mitglieder, können dies öffnen und alles darin sehen, einschließlich Nachrichten, Dateien und anderer Inhalte. Du kannst das später ändern.",
  "share.confirmOrganizationAction": "Mit Organisation teilen",
  "share.confirmOrganizationSharing": "Wird geteilt...",
  "share.confirmPublicTitle": "Mit allen teilen, die den Link haben?",
  "share.confirmPublicDescription":
    "Alle, die den Link haben, auch Personen außerhalb deiner Organisation, können dies öffnen und alles darin sehen. Du kannst das später ändern.",
  "share.confirmPublicAction": "Öffentlich teilen",
  "settings.emailTitle": "E-Mail-Adresse",
  "settings.emailChange": "E-Mail-Adresse ändern",
  "settings.emailChanging": "Wird gesendet...",
  "settings.emailChangeSent":
    "Prüfe deine E-Mails, um diese Änderung zu bestätigen.",
  "settings.emailChangeError": "Bestätigung konnte nicht gesendet werden.",
  "settings.emailNewLabel": "Neue E-Mail-Adresse",
  "settings.emailNewPlaceholder": "Neue E-Mail-Adresse eingeben",
  "usage.builderCredits": "Builder-Credits",
  "featureFlags.builderCreditReferrals.name": "Builder-Guthabenempfehlungen",
  "featureFlags.builderCreditReferrals.description":
    "Empfehlungsdetails des verbundenen Builder-Arbeitsbereichs unter „Nutzung“ anzeigen.",
  "featureFlags.scope.appliesTo": "Gilt für",
  "featureFlags.scope.org": "Diese Organisation",
  "featureFlags.scope.global": "Alle Organisationen",
  "featureFlags.scope.setForOrg": "Für diese Organisation festgelegt",
  "featureFlags.scope.setForGlobal": "Für alle Organisationen festgelegt",
  "featureFlags.scope.overridesGlobal":
    "Ersetzt die Regel für alle Organisationen",
  "featureFlags.scope.overridesGlobalTooltip":
    "Die eigene Regel dieser Organisation ersetzt die Regel für alle Organisationen. Diese lautet: {{audience}}.",
  "featureFlags.scope.unreadable": "Konnte nicht gelesen werden",
  "featureFlags.scope.enableForMeOrg":
    "Fügt dich der Regel dieser Organisation hinzu",
  "featureFlags.scope.enableForMeGlobal":
    "Fügt dich der Regel für alle Organisationen hinzu",
  "featureFlags.scope.turnOffOrg": "Für diese Organisation deaktivieren",
  "featureFlags.scope.turnOffGlobal": "Für alle Organisationen deaktivieren",
  "featureFlags.scope.turnOffOrgTitle":
    "{{name}} für diese Organisation deaktivieren?",
  "featureFlags.scope.turnOffGlobalTitle":
    "{{name}} für alle Organisationen deaktivieren?",
  "featureFlags.scope.turnOffOrgDescription":
    "Damit verlieren alle Personen in dieser Organisation sofort den Zugriff. Du kannst später einen neuen Rollout konfigurieren.",
  "featureFlags.scope.turnOffGlobalDescription":
    "Damit wird der Zugriff in jeder Organisation ohne eigene Regel sofort entfernt. Du kannst später einen neuen Rollout konfigurieren.",
  "featureFlags.scope.summaryOrg": "In dieser Organisation: {{audience}}.",
  "featureFlags.scope.summaryGlobal": "In allen Organisationen: {{audience}}.",
  "featureFlags.scope.orgKeepsOwnRule":
    "Diese Organisation behält ihre eigene Regel.",
  "usage.inviteFriends": "Freunde einladen",
  "usage.inviteCredits":
    "Erhalte {{amount}} Builder-Credits, wenn sich ein Freund anmeldet.",
  "usage.copyInviteLink": "Einladungslink kopieren",
  "usage.inviteLinkCopied": "Einladungslink kopiert",
  "usage.creditBalance": "Workspace-Guthaben",
  "usage.monthlyLimit": "Monatliches Limit",
  "usage.dailyDefaultLimit": "Tägliches Standardlimit",
  "usage.creditUsedOfLimit": "{{used}} von {{limit}} verbraucht",
  "usage.creditRemaining": "{{amount}} verbleibend",
  "usage.creditUsageUnavailable":
    "Der Builder-Credit-Verbrauch konnte nicht geladen werden.",
  "usage.estimatedBuilderCredits": "~{{amount}} geschätzte Credits",
  "usage.otherUsdSpend": "{{amount}} USD sonstige",
  "usage.noBuilderCredits": "0 Builder-Credits",
  "usage.otherUnclassifiedSpend":
    "Sonstige oder nicht zugeordnete Ausgaben in USD",
  "usage.providerSpendDetail":
    "Anbieteraufrufe oder ältere Aufrufe außerhalb der Builder-Abrechnung",
  "usage.providerSpendToday":
    "Sonstige oder nicht zugeordnete Nutzung heute: {{amount}}",
  "usage.driverCreditsAndUsd": "Builder-Credits / USD",
  "observability.insights.verdictSmooth": "Läuft reibungslos",
  "observability.insights.verdictLook_one":
    "{{count}} Punkt, der einen Blick wert ist",
  "observability.insights.verdictLook_other":
    "{{count}} Punkte, die einen Blick wert sind",
  "observability.insights.verdictProblems_one": "{{count}} Problem",
  "observability.insights.verdictProblems_other": "{{count}} Probleme",
  "observability.insights.spentSummary_one":
    "{{amount}} ausgegeben für {{count}} Prompt in den letzten {{days}} Tagen.",
  "observability.insights.spentSummary_other":
    "{{amount}} ausgegeben für {{count}} Prompts in den letzten {{days}} Tagen.",
  "observability.insights.handledLabel": "Erledigt von Agent-Native:",
  "observability.insights.handledHeading": "Erledigt von Agent-Native",
  "observability.insights.handledParallel":
    "Hat {{count}} Tool-Aufrufe gleichzeitig ausgeführt, etwa {{duration}} schneller als einzeln nacheinander.",
  "observability.insights.handledRecovered_one":
    "Hat sich von {{count}} Tool-Fehler erholt, ohne anzuhalten.",
  "observability.insights.handledRecovered_other":
    "Hat sich von {{count}} Tool-Fehlern erholt, ohne anzuhalten.",
  "observability.insights.avgPerPrompt": "Durchschnitt pro Prompt",
  "observability.insights.completed": "Abgeschlossen",
  "observability.insights.completedDetail":
    "{{done}} von den letzten {{total}}",
  "observability.insights.completedRecovered_one":
    "{{done}} von den letzten {{total}}, nach Erholung von {{count}} Tool-Fehler",
  "observability.insights.completedRecovered_other":
    "{{done}} von den letzten {{total}}, nach Erholung von {{count}} Tool-Fehlern",
  "observability.insights.typicalTime": "Typische Dauer",
  "observability.insights.median": "Median",
  "observability.insights.sampleNote":
    "Abschlussrate, typische Dauer, was Agent-Native übernommen hat, und die Hinweise beruhen auf den letzten {{shown}} von {{total}} Prompts.",
  "observability.insights.changeSame":
    "unverändert gegenüber dem vorherigen Zeitraum",
  "observability.insights.changeUp":
    "↑ {{percent}} % gegenüber dem vorherigen Zeitraum",
  "observability.insights.changeDown":
    "↓ {{percent}} % gegenüber dem vorherigen Zeitraum",
  "observability.insights.kindProblem": "Problem",
  "observability.insights.kindSaving": "Einsparpotenzial",
  "observability.insights.kindInfo": "Gut zu wissen",
  "observability.insights.fixLabel": "Lösung:",
  "observability.insights.openPrompt": "Prompt öffnen",
  "observability.insights.seePrompts_one": "{{count}} Prompt ansehen",
  "observability.insights.seePrompts_other": "{{count}} Prompts ansehen",
  "observability.insights.erroredTitle_one":
    "{{count}} Prompt endete mit einem Fehler",
  "observability.insights.erroredTitle_other":
    "{{count}} Prompts endeten mit einem Fehler",
  "observability.insights.erroredBody":
    "Der Agent hat gestoppt, bevor er fertig war.",
  "observability.insights.erroredFix":
    "Öffne einen Prompt, um zu sehen, was er zuletzt getan hat, bevor er gestoppt hat.",
  "observability.insights.toolFailedTitle_one":
    "Das Tool {{tool}} ist in {{count}} Prompt fehlgeschlagen",
  "observability.insights.toolFailedTitle_other":
    "Das Tool {{tool}} ist in {{count}} Prompts fehlgeschlagen",
  "observability.insights.toolFailedSaid": "Es meldete: „{{error}}“",
  "observability.insights.toolFailedGeneric":
    "Das Tool hat einen Fehler gemeldet.",
  "observability.insights.toolRecoveredAll":
    "Der Agent hat sich jedes Mal erholt und die Aufgabe abgeschlossen.",
  "observability.insights.toolRecoveredSome":
    "Der Agent hat sich in {{count}} davon erholt und abgeschlossen.",
  "observability.insights.restartTitle":
    "Der Neustart hat etwa {{amount}} gekostet ({{percent}} % der Ausgaben)",
  "observability.insights.restartBody":
    "Bei {{count}} von {{total}} aktuellen Prompts hat der Agent nach {{reason}} die gesamte Konversation erneut gesendet, statt das bereits Gesendete wiederzuverwenden.",
  "observability.insights.reasonToolLookup": "dem Abrufen neuer Tools",
  "observability.insights.reasonPrefixChanged":
    "einer Änderung am Anfang seiner Anweisungen",
  "observability.insights.fixToolLookup":
    "Lade die von dieser App verwendeten Tools vorab mit initialToolNames, damit die Tool-Liste während des gesamten Prompts gleich bleibt.",
  "observability.insights.fixPrefixChanged":
    "Halte sich ändernde Inhalte wie Zeitstempel oder Status pro Schritt aus dem System-Prompt heraus.",
  "observability.insights.priciestTitle":
    "Ein Prompt hat {{percent}} % der letzten Ausgaben verursacht",
  "observability.insights.priciestBody_one":
    "„{{prompt}}“ hat {{amount}} über {{count}} Schritt gekostet.",
  "observability.insights.priciestBody_other":
    "„{{prompt}}“ hat {{amount}} über {{count}} Schritte gekostet.",
  "observability.insights.untitledPrompt": "Unbenannter Prompt",
  "observability.insights.promptsHeading": "Prompts",
  "observability.insights.showing": "Zeigt {{count}}",
  "observability.insights.sortNewest": "Neueste",
  "observability.insights.sortCost": "Teuerste",
  "observability.insights.emptyPrompts":
    "Noch keine Prompts in diesem Zeitraum. Sie erscheinen hier ein paar Sekunden nach Abschluss.",
  "observability.insights.promptNotSaved":
    "Prompt-Text wurde nicht gespeichert",
  "observability.insights.ratedHelpful": "Als hilfreich bewertet",
  "observability.insights.ratedUnhelpful": "Als nicht hilfreich bewertet",
  "observability.insights.notRated": "Nicht bewertet",
  "observability.insights.stoppedWithError": "Mit einem Fehler gestoppt",
  "observability.insights.detailsUnavailable":
    "Schrittdetails sind nicht mehr verfügbar",
  "observability.insights.answered": "Beantwortet",
  "observability.insights.finished": "Abgeschlossen",
  "observability.insights.startedOverShort": "{{count}}× neu gestartet",
  "observability.insights.recoveredShort_one":
    "von {{count}} Tool-Fehler erholt",
  "observability.insights.recoveredShort_other":
    "von {{count}} Tool-Fehlern erholt",
  "observability.insights.toolsFailedShort_one":
    "{{count}} Tool fehlgeschlagen",
  "observability.insights.toolsFailedShort_other":
    "{{count}} Tools fehlgeschlagen",
  "observability.insights.headerDuration": "in {{duration}}",
  "observability.insights.stepsCount_one": "{{count}} Schritt",
  "observability.insights.stepsCount_other": "{{count}} Schritte",
  "observability.insights.whatItDid": "Was er getan hat:",
  "observability.insights.replyNotSaved":
    "Der Antworttext wurde für diesen Prompt nicht gespeichert.",
  "observability.insights.showAll": "Alle anzeigen",
  "observability.insights.showLess": "Weniger anzeigen",
  "observability.insights.moreTools": "+{{count}} weitere",
  "observability.insights.failedSuffix": "fehlgeschlagen",
  "observability.insights.timesCount": "{{label}} ×{{count}}",
  "observability.insights.startedOverNote_one":
    "{{count}} Mal neu gestartet nach {{reason}}. Das hat etwa {{amount}} von {{total}} gekostet.",
  "observability.insights.startedOverNote_other":
    "{{count}} Mal neu gestartet nach {{reason}}. Das hat etwa {{amount}} von {{total}} gekostet.",
  "observability.insights.toolFailedNote_one":
    "Das Tool {{tool}} ist {{count}} Mal fehlgeschlagen.",
  "observability.insights.toolFailedNote_other":
    "Das Tool {{tool}} ist {{count}} Mal fehlgeschlagen.",
  "observability.insights.toolFailedRecoveredNote_one":
    "Das Tool {{tool}} ist {{count}} Mal fehlgeschlagen, aber der Agent hat weitergemacht und abgeschlossen.",
  "observability.insights.toolFailedRecoveredNote_other":
    "Das Tool {{tool}} ist {{count}} Mal fehlgeschlagen, aber der Agent hat weitergemacht und abgeschlossen.",
  "observability.insights.showSteps_one": "{{count}} Schritt anzeigen",
  "observability.insights.showSteps_other": "{{count}} Schritte anzeigen",
  "observability.insights.hideSteps": "Schritte ausblenden",
  "observability.insights.costDetails": "Kostendetails und Prüfungen",
  "observability.insights.turnReply": "Antwort geschrieben",
  "observability.insights.turnThought": "Durchdacht",
  "observability.insights.startedOverTag": "neu gestartet",
  "observability.insights.toolFailedTag": "Tool fehlgeschlagen",
  "observability.insights.turnContext":
    "Hat {{tokens}} Tokens Kontext gesendet, {{percent}} % davon aus früheren Anfragen wiederverwendet.",
  "observability.insights.turnExpired":
    "Der gespeicherte Kontext war nach einer Pause abgelaufen – das ist normal.",
  "observability.insights.turnOutput": "Hat {{tokens}} Tokens geschrieben.",
  "observability.insights.turnRestart":
    "Neu gestartet nach {{reason}} – etwa {{amount}} mehr, als die Wiederverwendung gekostet hätte.",
  "observability.insights.noCacheCompare":
    "Zu Listenpreisen hat die Wiederverwendung früheren Kontexts diesen Prompt von {{noCache}} auf {{estimated}} gesenkt.",
  "observability.insights.partReused": "Wiederverwendeter Kontext",
  "observability.insights.partSaved": "Im Cache gespeichert",
  "observability.insights.partNew": "Neuer Kontext",
  "observability.insights.partOutput": "Vom Modell geschrieben",
  "observability.insights.checksHeading": "Automatische Prüfungen",
  "observability.insights.checksNone": "Es wurden keine erfasst.",
  "observability.insights.checksGraded": "(von einem Modell bewertet)",
  "observability.insights.checksNote":
    "Framework-Prüfungen betrachten, wie der Lauf verlaufen ist (Fehler, Schritte, Geschwindigkeit), nicht, ob das Ergebnis gut war.",
  "observability.insights.lookedForTools": "Hat nach weiteren Tools gesucht",
  "observability.insights.prevPrompt": "Vorheriger Prompt (K)",
  "observability.insights.nextPrompt": "Nächster Prompt (J)",
  "observability.insights.toolVerb.add": "{{object}} hinzugefügt",
  "observability.insights.toolVerb.analyze": "{{object}} analysiert",
  "observability.insights.toolVerb.apply": "{{object}} angewendet",
  "observability.insights.toolVerb.capture": "{{object}} erfasst",
  "observability.insights.toolVerb.check": "{{object}} geprüft",
  "observability.insights.toolVerb.connect": "{{object}} verbunden",
  "observability.insights.toolVerb.create": "{{object}} erstellt",
  "observability.insights.toolVerb.delete": "{{object}} gelöscht",
  "observability.insights.toolVerb.duplicate": "{{object}} dupliziert",
  "observability.insights.toolVerb.edit": "{{object}} bearbeitet",
  "observability.insights.toolVerb.export": "{{object}} exportiert",
  "observability.insights.toolVerb.fetch": "{{object}} abgerufen",
  "observability.insights.toolVerb.find": "{{object}} gefunden",
  "observability.insights.toolVerb.generate": "{{object}} generiert",
  "observability.insights.toolVerb.index": "{{object}} indiziert",
  "observability.insights.toolVerb.insert": "{{object}} eingefügt",
  "observability.insights.toolVerb.list": "{{object}} aufgelistet",
  "observability.insights.toolVerb.move": "{{object}} verschoben",
  "observability.insights.toolVerb.navigate": "{{object}} navigiert",
  "observability.insights.toolVerb.open": "{{object}} geöffnet",
  "observability.insights.toolVerb.present": "{{object}} präsentiert",
  "observability.insights.toolVerb.propose": "{{object}} vorgeschlagen",
  "observability.insights.toolVerb.query": "{{object}} abgefragt",
  "observability.insights.toolVerb.read": "{{object}} gelesen",
  "observability.insights.toolVerb.remove": "{{object}} entfernt",
  "observability.insights.toolVerb.rename": "{{object}} umbenannt",
  "observability.insights.toolVerb.reply": "{{object}} beantwortet",
  "observability.insights.toolVerb.resolve": "{{object}} gelöst",
  "observability.insights.toolVerb.run": "{{object}} ausgeführt",
  "observability.insights.toolVerb.save": "{{object}} gespeichert",
  "observability.insights.toolVerb.search": "{{object}} durchsucht",
  "observability.insights.toolVerb.send": "{{object}} gesendet",
  "observability.insights.toolVerb.set": "{{object}} gesetzt",
  "observability.insights.toolVerb.take": "{{object}} aufgenommen",
  "observability.insights.toolVerb.update": "{{object}} aktualisiert",
  "observability.insights.toolVerb.upload": "{{object}} hochgeladen",
  "observability.insights.toolVerb.view": "{{object}} angesehen",
  "observability.insights.toolVerb.write": "{{object}} geschrieben",
  "billing.builderCreditLimitTitle": "Deine Builder-Credits sind aufgebraucht",
  "billing.builderCreditLimitEmailBody":
    "Eine KI-Anfrage wurde gestoppt, weil dein verbundenes Builder-Konto keine Credits mehr hat. Führe ein Upgrade deines Builder-Tarifs durch, um fortzufahren.",
  "billing.builderCreditUpgrade": "Tarif upgraden",
  "settings.usage.tabsLabel": "Nutzungsansichten",
  "settings.usage.tabOverview": "Übersicht",
  "settings.usage.tabActivity": "Aktivität",
  "settings.usage.rangeLabel": "Zeitraum",
  "settings.usage.range7": "Letzte 7 Tage",
  "settings.usage.range30": "Letzte 30 Tage",
  "settings.usage.range90": "Letzte 90 Tage",
  "settings.usage.appFilterLabel": "App",
  "settings.usage.allApps": "Alle Apps",
  "settings.usage.unattributedApp": "Nicht zugeordnet",
  "settings.usage.unclassifiedUsage": "Nicht zugeordnete Nutzung",
  "settings.usage.peopleFilterLabel": "Personen",
  "settings.usage.everyone": "Alle",
  "settings.usage.justYou": "Nur du",
  "settings.usage.estimatedSpend": "Geschätzte Kosten",
  "settings.usage.creditSpend": "Builder.io-Credit-Verbrauch",
  "settings.usage.yourEstimatedSpend": "Deine geschätzten Kosten",
  "settings.usage.yourCreditSpend": "Dein Builder.io-Credit-Verbrauch",
  "settings.usage.calls": "Aufrufe",
  "settings.usage.chatgptPlanUsage": "Nutzung des ChatGPT-Plans",
  "settings.usage.tokens": "Tokens",
  "settings.usage.activePeople": "Aktive Personen",
  "settings.usage.history": "Nutzungsverlauf",
  "settings.usage.historyDimensionLabel": "Nutzungsverlauf gruppieren",
  "settings.usage.byFeature": "Nach Funktion",
  "settings.usage.byApp": "Nach App",
  "settings.usage.byModel": "Nach Modell",
  "settings.usage.bySurface": "Nach Oberfläche",
  "settings.usage.historyChartLabel": "Tägliche Nutzung",
  "settings.usage.noUsage": "Keine Nutzung in diesem Zeitraum.",
  "settings.usage.total": "Gesamt",
  "settings.usage.featureChat": "Chat",
  "settings.usage.featureSubAgents": "Sub-Agenten",
  "settings.usage.featureAutomations": "Automatisierungen",
  "settings.usage.other": "Sonstige",
  "settings.usage.unknownModel": "Unbekanntes Modell",
  "settings.usage.surfaceApp": "In der App",
  "settings.usage.topChats": "Top-Chats",
  "settings.usage.untitledChat": "Unbenannter Chat",
  "settings.usage.titleUnavailable": "Titel konnte nicht geladen werden",
  "settings.usage.showAll": "Alle anzeigen",
  "settings.usage.showLess": "Weniger anzeigen",
  "settings.usage.topPeople": "Top-Personen",
  "settings.usage.you": "Du",
  "settings.usage.toolCalls": "Tool-Aufrufe",
  "settings.usage.toolCallsChartLabel": "Tool-Aufrufe pro Tag",
  "settings.usage.noToolCalls": "Keine Tool-Aufrufe in diesem Zeitraum.",
  "settings.usage.toolCallsUnavailable":
    "Tool-Aufrufe konnten nicht geladen werden.",
  "settings.usage.modelCalls": "Modellaufrufe",
  "settings.usage.modelCallsDimensionLabel": "Modellaufrufe gruppieren",
  "settings.usage.modelCallsChartLabel": "Modellaufrufe pro Tag",
  "settings.usage.noModelCalls": "Keine Modellaufrufe in diesem Zeitraum.",
  "settings.usage.recentPrompts": "Letzte Prompts",
  "settings.usage.promptNotCaptured": "Prompt nicht erfasst",
  "settings.usage.promptUnavailable": "Prompt konnte nicht geladen werden",
  "settings.usage.loadError": "Nutzung konnte nicht geladen werden.",
  "settings.usage.yourAlerts": "Deine Benachrichtigungen",
  "settings.usage.alertsLoadError":
    "Benachrichtigungen konnten nicht geladen werden.",
  "settings.usage.alertDailySpend": "Tägliche Kosten",
  "settings.usage.alertMonthlySpend": "Monatliche Kosten",
  "settings.usage.alertDailyTokens": "Tägliche Tokens",
  "settings.usage.alertMonthlyTokens": "Monatliche Tokens",
  "settings.usage.alertOnTrack": "Im Rahmen",
  "settings.usage.alertOverLimit": "Über dem Limit",
  "settings.usage.alertDismissed": "Ausgeblendet",
  "settings.usage.alertOff": "Aus",
  "settings.usage.alertProgressDay": "{{current}} von {{limit}} heute",
  "settings.usage.alertProgressMonth": "{{current}} von {{limit}} diesen Monat",
  "settings.usage.alertChannelsBoth": "In der App und per E-Mail",
  "settings.usage.alertChannelInApp": "In der App",
  "settings.usage.alertChannelEmail": "E-Mail",
  "settings.usage.alertDefault": "Standard",
  "settings.usage.alertEdit": "Bearbeiten",
  "settings.usage.alertDialogTitle": "Benachrichtigung: {{name}}",
  "settings.usage.alertThreshold": "Benachrichtigen ab",
  "settings.usage.alertHintDayAll": "Pro Tag, über alle Apps.",
  "settings.usage.alertHintMonthAll": "Pro Monat, über alle Apps.",
  "settings.usage.alertHintDayApp": "Pro Tag, in {{app}}.",
  "settings.usage.alertHintMonthApp": "Pro Monat, in {{app}}.",
  "settings.usage.alertNotify": "Benachrichtigen per",
  "settings.usage.alertEnabled": "Benachrichtigung an",
  "settings.usage.alertReset": "Auf Standard zurücksetzen",
  "settings.usage.alertInvalidLimit": "Gib einen Betrag größer als null ein.",
  "settings.usage.alertNoChannel":
    "Wähle mindestens einen Benachrichtigungsweg.",
  "settings.usage.alertSaveError":
    "Die Benachrichtigung konnte nicht gespeichert werden.",
  "settings.usage.unitUsd": "USD",
  "settings.usage.unitCredits": "Credits",
  "settings.usage.unitTokens": "Tokens",
  "settings.usage.creditAmount_one": "{{amount}} Credit",
  "settings.usage.creditAmount_other": "{{amount}} Credits",
  "settings.usage.tokenAmount_one": "{{amount}} Token",
  "settings.usage.tokenAmount_other": "{{amount}} Tokens",
  "settings.storage.provider": "Anbieter",
  "settings.storage.providerOther": "Anderer S3-kompatibler Dienst",
  "settings.storage.endpoint": "Endpunkt-URL",
  "settings.storage.bucket": "Bucket",
  "settings.storage.accessKeyId": "Zugriffsschlüssel-ID",
  "settings.storage.secretAccessKey": "Geheimer Zugriffsschlüssel",
  "settings.storage.region": "Region",
  "settings.storage.publicUrl": "Öffentliche URL",
  "settings.storage.optional": "Optional",
  "settings.storage.saved": "Gespeichert",
  "settings.storage.hintAws": "Verwende den Regions-Endpunkt deines Buckets.",
  "settings.storage.hintR2":
    "Du findest ihn in den Einstellungen deines R2-Buckets.",
  "settings.storage.hintSupabase":
    "Du findest ihn in den Storage-Einstellungen deines Projekts.",
  "settings.storage.hintOther":
    "MinIO, Backblaze B2, Wasabi und DigitalOcean Spaces funktionieren auch.",
  "settings.storage.save": "Speichern",
  "settings.storage.saving": "Wird gespeichert…",
  "settings.storage.cancel": "Abbrechen",
  "settings.storage.clear": "Zugangsdaten löschen",
  "settings.storage.clearing": "Wird gelöscht…",
  "settings.storage.clearTitle": "Speicher-Zugangsdaten löschen?",
  "settings.storage.clearBuilder":
    "Neue Uploads gehen in den Builder.io-Speicher.",
  "settings.storage.clearNoFallback":
    "Uploads schlagen fehl, bis du wieder einen Speicher einrichtest.",
  "settings.storage.clearExisting": "Vorhandene Dateien bleiben in {{bucket}}.",
  "settings.storage.clearExistingGeneric":
    "Vorhandene Dateien bleiben in deinem Bucket.",
  "settings.storage.invalidUrl":
    "Verwende eine URL, die mit https:// oder http:// beginnt.",
  "settings.storage.invalidBucket":
    "Bucket-Namen bestehen aus Buchstaben, Ziffern, Punkten, Bindestrichen und Unterstrichen.",
  "settings.storage.savedNotice":
    "Dateispeicher gespeichert. Neue Uploads gehen in {{bucket}}.",
  "settings.storage.cleared": "Speicher-Zugangsdaten gelöscht.",
  "settings.storage.clearedBuilder":
    "Speicher-Zugangsdaten gelöscht. Neue Uploads gehen zu Builder.io.",
  "settings.storage.saveFailed":
    "Dateispeicher konnte nicht gespeichert werden.",
  "settings.storage.clearFailed":
    "Speicher-Zugangsdaten konnten nicht gelöscht werden.",
  "settings.timezoneLoadFailed": "Deine Zeitzone konnte nicht geladen werden.",
  "settings.storage.loadFailed":
    "Dateispeicher-Einstellungen konnten nicht geladen werden.",
  "settings.storage.retry": "Erneut versuchen",
  "settings.storage.unreadable":
    "Einige gespeicherte Speichereinstellungen konnten nicht geprüft werden. Versuche es erneut oder ersetze unlesbare Pflichtwerte vor dem Speichern.",
  "settings.storage.unreadableField":
    "Der gespeicherte Wert kann nicht gelesen werden. Gib ihn erneut ein.",
  "settings.storage.clearUnreadableField": "Unlesbares Feld {{field}} löschen",
  "settings.storage.unreadableFieldCleared":
    "Dieser gespeicherte Wert wird beim Speichern entfernt.",
  "settings.storage.adminOnly":
    "Nur Inhaber und Admins der Organisation können den Dateispeicher ändern.",
  "settings.audit.action": "Aktion",
  "settings.audit.agentVia": "Agent über {{protocol}}",
  "settings.audit.allApps": "Alle Apps",
  "settings.audit.app": "App",
  "settings.audit.approval": "Genehmigung",
  "settings.audit.approvalAgentChat": "Im Agent-Chat genehmigt",
  "settings.audit.approvalA2AReview":
    "Auf der Prüfseite für Agent-Aktionen genehmigt",
  "settings.audit.approvalMcpClient":
    "Vom MCP-Client akzeptiert (nicht verifiziert)",
  "settings.audit.approvalMcpReview":
    "Auf der Prüfseite für MCP-Aktionen genehmigt",
  "settings.audit.approvalCliPrompt":
    "In der CLI-Abfrage genehmigt (nicht verifiziert)",
  "settings.audit.approvalCliFlag":
    "Mit --approved erneut ausgeführt (nicht verifiziert)",
  "settings.audit.changedBy": "Geändert von",
  "settings.audit.close": "Schließen",
  "settings.audit.empty": "Keine Änderungen in diesem Zeitraum.",
  "settings.audit.emptyDescription":
    "Hier erscheinen Änderungen von Personen und vom Agenten.",
  "settings.audit.failed": "Fehlgeschlagen",
  "settings.audit.input": "Eingabe",
  "settings.audit.inputLoadFailed": "Die Eingabe konnte nicht geladen werden.",
  "settings.audit.last30Days": "Letzte 30 Tage",
  "settings.audit.last7Days": "Letzte 7 Tage",
  "settings.audit.last90Days": "Letzte 90 Tage",
  "settings.audit.loadFailed": "Das Audit-Log konnte nicht geladen werden.",
  "settings.audit.loading": "Audit-Log wird geladen",
  "settings.audit.oauthClient": "OAuth-Client",
  "settings.audit.onBehalfOf": "Im Auftrag von",
  "settings.audit.range": "Zeitraum",
  "settings.audit.refused": "Abgelehnt",
  "settings.audit.reportedClient": "Selbst gemeldeter Client",
  "settings.audit.result": "Ergebnis",
  "settings.audit.showMore": "{{count}} weitere anzeigen",
  "settings.audit.succeeded": "Erfolgreich",
  "settings.audit.system": "System",
  "settings.audit.target": "Ziel",
  "settings.audit.when": "Zeitpunkt",
  "accountMenu.label": "Konto",
  "accountMenu.loading": "Konto wird geladen",
  "accountMenu.triggerLabel": "{{name}}, {{organization}}",
  "accountMenu.triggerLabelDemo": "{{name}}, {{organization}}, Demo-Modus",
  "accountMenu.personal": "Persönlich",
  "accountMenu.demoMode": "Demo-Modus",
  "accountMenu.demoModeOn": "Demo-Modus ist aktiv",
  "accountMenu.demoModeDescription":
    "Angezeigte E-Mail-Adressen und unterstützte Diagramme werden für Präsentationen angepasst. Dein Konto und deine Berechtigungen bleiben unverändert.",
  "accountMenu.turnOffDemoMode": "Demo-Modus ausschalten",
  "accountMenu.invitations": "Einladungen",
  "accountMenu.joinYourTeam": "Deinem Team beitreten",
  "accountMenu.join": "Beitreten",
  "accountMenu.yourWorkspace": "Dein Workspace",
  "accountMenu.createOrganization": "Organisation erstellen",
  "accountMenu.organizationName": "Name der Organisation",
  "accountMenu.create": "Erstellen",
  "accountMenu.usage": "Nutzung",
  "accountMenu.getApps": "Apps und Erweiterungen holen",
  "accountMenu.back": "Zurück",
  "settingsOrg.general.organization": "Organisation",
  "settingsOrg.general.name": "Name",
  "settingsOrg.general.nameLocked":
    "Inhaber und Admins können den Namen ändern.",
  "settingsOrg.general.membership": "Mitgliedschaft",
  "settingsOrg.general.yourRole": "Deine Rolle",
  "settingsOrg.general.deleteDescription":
    "Löscht {{name}}, die Mitglieder und alle Daten dauerhaft.",
  "settingsOrg.members.removeTitle": "{{name}} entfernen?",
  "settingsOrg.members.removeDescription":
    "Die Person verliert den Zugriff auf {{org}}. Was ihr gehört, geht an die Person, die du auswählst.",
  "settingsOrg.members.roleFor": "Rolle für {{name}}",
  "settingsOrg.members.moreActions": "Weitere Aktionen für {{name}}",
  "settingsOrg.members.removing": "Wird entfernt…",
  "settingsOrg.members.groupsEmpty":
    "Gruppiere Mitglieder, um den App-Zugriff gemeinsam zu verwalten.",
  "settingsOrg.auth.signIn": "Anmeldung",
  "settingsOrg.auth.joining": "Beitreten",
  "settingsOrg.auth.betweenApps": "Zwischen Apps",
  "settingsOrg.auth.methodsEmailOnly": "E-Mail und Passwort.",
  "settingsOrg.auth.methodsEmailAndOne":
    "E-Mail und Passwort sowie {{method}}.",
  "settingsOrg.auth.methodsEmailAndTwo":
    "E-Mail und Passwort, {{first}} und {{second}}.",
  "settingsOrg.auth.emailPassword": "E-Mail und Passwort",
  "settingsOrg.auth.emailPasswordNote": "In jeder Bereitstellung aktiv.",
  "settingsOrg.auth.methodConfigured":
    "Auf deinem Host mit diesen Variablen eingerichtet.",
  "settingsOrg.auth.methodNotConfigured":
    "Nicht eingerichtet. Füge diese Variablen auf deinem Host hinzu und stelle dann neu bereit.",
  "settingsOrg.auth.methodOn": "An",
  "settingsOrg.auth.methodOff": "Aus",
  "settingsOrg.auth.requireHint":
    "Um eine dieser Methoden für alle in {{org}} vorzuschreiben, nutze die Organisationsanmeldung.",
  "settingsOrg.auth.view": "Anzeigen",
  "settingsOrg.auth.close": "Schließen",
  "settingsOrg.apps.access": "Zugriff",
  "settingsOrg.apps.browse": "Apps durchsuchen",
  "settingsOrg.apps.defaults": "Standards",
  "settingsOrg.search.domainAutoJoin":
    "Automatischer Beitritt per E-Mail-Domain",
  "settingsOrg.search.roles": "Mitgliederrollen",
  "settingsOrg.learnMore": "Mehr erfahren",
  "settingsOrg.moreInformation": "Weitere Informationen",
  "settingsOrg.general.workspaceUrl": "Workspace-URL",
  "settingsOrg.general.workspaceUrlDescription":
    "Verbinde das App-Verzeichnis dieser Organisation über Bereitstellungen hinweg.",
  "settingsOrg.general.workspaceUrlHelp":
    "Andere Bereitstellungen verwenden diese URL, um Workspace-Apps zu entdecken. Mitglieder werden nicht automatisch weitergeleitet.",
  "settingsOrg.general.editWorkspaceUrl": "Workspace-URL bearbeiten",
  "settingsOrg.general.removeWorkspaceUrl": "Workspace-URL entfernen",
  "settingsOrg.general.setWorkspaceUrl": "URL festlegen",
  "settingsOrg.auth.domainDescription":
    "Personen mit einer @{{domain}}-E-Mail-Adresse automatisch hinzufügen.",
  "settingsOrg.auth.domainDescriptionNoDomain":
    "Personen mit deiner geschäftlichen E-Mail-Domain automatisch hinzufügen.",
  "settingsOrg.auth.domainHelp":
    "Wer sich mit einer E-Mail-Adresse dieser Domain registriert, tritt der Organisation bei. Nur deine eigene E-Mail-Domain ist möglich, kostenlose E-Mail-Anbieter sind nicht erlaubt.",
  "settingsOrg.auth.editDomain": "Domain bearbeiten",
  "settingsOrg.auth.removeDomain": "Domain entfernen",
  "settingsOrg.auth.sharedSecret": "Gemeinsames Secret",
  "settingsOrg.auth.sharedSecretSet":
    "Festgelegt. Damit können sich die Apps in diesem Workspace gegenseitig verifizieren.",
  "settingsOrg.auth.sharedSecretNotSet":
    "Nicht festgelegt. Damit können sich die Apps in diesem Workspace gegenseitig verifizieren.",
  "settingsOrg.auth.memberDelegation":
    "Identitätsdelegierung für Organisationsmitglieder",
  "settingsOrg.auth.memberDelegationHelp":
    "Verbundene Apps mit diesem gemeinsamen Organisations-Secret können beim Aufruf dieser App die Identität eines beliebigen aktuellen Mitglieds annehmen. Diese App prüft die aktuelle Mitgliederliste und beschränkt den delegierten Organisationszugriff auf Berechtigungen der Mitgliedsrolle.",
  "settingsOrg.auth.secretNotSetValue": "Nicht festgelegt",
  "settingsOrg.auth.manage": "Verwalten",
  "settingsOrg.auth.reveal": "Anzeigen",
  "settingsOrg.auth.hide": "Ausblenden",
  "settingsOrg.auth.regenerate": "Neu generieren",
  "settingsOrg.auth.syncToApps": "Mit Apps synchronisieren",
  "settingsOrg.auth.pasteSecret": "Secret einfügen",
  "settingsOrg.auth.pasteSecretLabel": "Gemeinsames Secret einfügen",
  "settingsOrg.auth.syncing": "Wird mit Apps synchronisiert…",
  "settingsOrg.auth.syncErrorStatus": "HTTP {{status}}",
  "settingsOrg.invite.emails": "E-Mail-Adressen",
  "settingsOrg.invite.emailPlaceholder": "name@firma.de",
  "settingsOrg.invite.note":
    "Jede Person meldet sich mit genau dieser E-Mail-Adresse an, um anzunehmen.",
  "settingsOrg.invite.noteNoEmail":
    "Einladungen werden nicht per E-Mail verschickt, also bitte jede Person, sich mit genau dieser E-Mail-Adresse anzumelden.",
  "settingsOrg.invite.role": "Rolle",
  "settingsOrg.invite.member": "Mitglied",
  "settingsOrg.invite.admin": "Admin",
  "settingsOrg.invite.ownerOnlyAdmin":
    "Nur der Eigentümer der Organisation kann Admins einladen.",
  "settingsOrg.invite.removeRow": "Entfernen",
  "settingsOrg.invite.addAnother": "Weitere hinzufügen",
  "settingsOrg.invite.pasteMany": "Mehrere einfügen",
  "settingsOrg.invite.importCsv": "CSV importieren",
  "settingsOrg.invite.pasteLabel":
    "Füge E-Mail-Adressen getrennt durch Kommas, Leerzeichen oder Zeilenumbrüche ein.",
  "settingsOrg.invite.addAsMembers": "Als Mitglieder hinzufügen",
  "settingsOrg.invite.addAsAdmins": "Als Admins hinzufügen",
  "settingsOrg.invite.add": "Hinzufügen",
  "settingsOrg.invite.send": "Einladungen senden",
  "settingsOrg.invite.sending": "Wird gesendet…",
  "settingsOrg.invite.invalidEmail":
    "Gib eine vollständige E-Mail-Adresse ein.",
  "settingsOrg.invite.csvNoEmails":
    "In dieser CSV wurden keine gültigen E-Mail-Adressen gefunden.",
  "settingsOrg.auth.synced_one": "Mit {{count}} App synchronisiert.",
  "settingsOrg.auth.synced_other": "Mit {{count}} Apps synchronisiert.",
  "settingsOrg.auth.syncedPartial_one":
    "Mit {{succeeded}} von {{count}} App synchronisiert. {{failed}} fehlgeschlagen.",
  "settingsOrg.auth.syncedPartial_other":
    "Mit {{succeeded}} von {{count}} Apps synchronisiert. {{failed}} fehlgeschlagen.",
  "settingsOrg.invite.sent_one": "{{count}} Einladung gesendet.",
  "settingsOrg.invite.sent_other": "{{count}} Einladungen gesendet.",
  "settingsOrg.invite.saved_one":
    "{{count}} Einladung gespeichert. Die Person sieht sie bei der Anmeldung.",
  "settingsOrg.invite.saved_other":
    "{{count}} Einladungen gespeichert. Die Personen sehen sie bei der Anmeldung.",
  "settingsShell.account.addPassword": "Passwort hinzufügen",
  "settingsShell.account.authenticatorCode": "Authenticator-Code",
  "settingsShell.account.change": "Ändern",
  "settingsShell.account.changeEmail": "E-Mail-Adresse ändern",
  "settingsShell.account.changePassword": "Passwort ändern",
  "settingsShell.account.confirmPassword": "Neues Passwort bestätigen",
  "settingsShell.account.currentPassword": "Aktuelles Passwort",
  "settingsShell.account.deletionDialogDescription":
    "Damit wird eine Löschanfrage an einen Administrator gesendet. Deine Daten bleiben erhalten, bis er sie prüft.",
  "settingsShell.account.done": "Fertig",
  "settingsShell.account.email": "E-Mail",
  "settingsShell.account.emailChangeError":
    "Bestätigung konnte nicht gesendet werden.",
  "settingsShell.account.emailChangeSent":
    "Prüfe deine E-Mails, um die Änderung zu bestätigen.",
  "settingsShell.account.languageAndRegion": "Sprache und Region",
  "settingsShell.account.languageDescription": "Gilt auf allen deinen Geräten.",
  "settingsShell.account.appearance": "Darstellung",
  "settingsShell.account.theme": "Design",
  "settingsShell.account.themeSystem": "System",
  "settingsShell.account.themeLight": "Hell",
  "settingsShell.account.themeDark": "Dunkel",
  "settingsShell.account.themeFamily": "Farbschema",
  "settingsShell.account.themeFamilyAgentNative": "Agent-Native",
  "settingsShell.account.themeFamilyOriginal": "Originalfarben der App",
  "settingsShell.account.themeFamilySaveError":
    "Das Farbschema konnte nicht aktualisiert werden. Versuch es noch einmal.",
  "settingsShell.account.manage": "Verwalten",
  "settingsShell.account.name": "Name",
  "settingsShell.account.nameDescription":
    "Wird in allen Agent-Native-Apps verwendet, wenn von dir die Rede ist.",
  "settingsShell.account.namePlaceholder": "Dein Name",
  "settingsShell.account.nameSaveError":
    "Dein Name konnte nicht aktualisiert werden.",
  "settingsShell.account.nameSaved": "Name aktualisiert",
  "settingsShell.account.newEmail": "Neue E-Mail-Adresse",
  "settingsShell.account.newPassword": "Neues Passwort",
  "settingsShell.account.password": "Passwort",
  "settingsShell.account.passwordDescription":
    "Füge ein Passwort hinzu, um dich auf eine weitere Art bei deinem Konto anzumelden.",
  "settingsShell.account.passwordLoadError":
    "Deine Anmeldemethoden konnten nicht geladen werden.",
  "settingsShell.account.passwordMinLength":
    "Wähle ein Passwort mit mindestens {{count}} Zeichen.",
  "settingsShell.account.passwordMismatch":
    "Die Passwörter stimmen nicht überein.",
  "settingsShell.account.passwordSaveError":
    "Passwort konnte nicht aktualisiert werden.",
  "settingsShell.account.passwordSaved": "Passwort aktualisiert",
  "settingsShell.account.photoError": "Foto konnte nicht aktualisiert werden.",
  "settingsShell.account.photoUpdated": "Foto aktualisiert",
  "settingsShell.account.photoRemoved": "Foto entfernt",
  "settingsShell.account.removePhoto": "Foto entfernen",
  "settingsShell.account.emailDeliveryUnavailable":
    "E-Mail-Versand ist hier nicht eingerichtet",
  "settingsShell.account.profilePhoto": "Profilfoto",
  "settingsShell.account.requestCopyDescription":
    "Ein Administrator prüft deine Identität und meldet sich bei dir.",
  "settingsShell.account.requestCopyLabel": "Kopie deiner Daten anfordern",
  "settingsShell.account.requestDeletionDescription":
    "Deine Daten bleiben erhalten, bis ein Administrator die Anfrage abschließt.",
  "settingsShell.account.requestDeletionLabel":
    "Löschung deiner Daten anfordern",
  "settingsShell.account.savePassword": "Passwort speichern",
  "settingsShell.account.sendConfirmation": "Bestätigung senden",
  "settingsShell.account.sending": "Wird gesendet...",
  "settingsShell.account.setUpTwoFactor": "Zwei-Faktor einrichten",
  "settingsShell.account.settingUp": "Wird eingerichtet...",
  "settingsShell.account.signIn": "Anmeldung",
  "settingsShell.account.timezone": "Zeitzone",
  "settingsShell.account.timezoneDescription":
    "Wird für Zeitstempel und geplante Automatisierungen verwendet.",
  "settingsShell.account.turnOffTwoFactor": "Zwei-Faktor deaktivieren",
  "settingsShell.account.turningOff": "Wird deaktiviert...",
  "settingsShell.account.twoFactor": "Zwei-Faktor-Authentifizierung",
  "settingsShell.account.twoFactorBackupCodes":
    "Bewahre diese Backup-Codes sicher auf. Jeder Code kann einmal verwendet werden, falls du keinen Zugriff mehr auf deinen Authenticator hast.",
  "settingsShell.account.twoFactorCodeError":
    "Gib den sechsstelligen Code aus deiner Authenticator-App ein.",
  "settingsShell.account.twoFactorDescription":
    "Verwende eine Authenticator-App, um deinem Konto einen zweiten Anmeldeschritt hinzuzufügen.",
  "settingsShell.account.twoFactorDisableError":
    "Zwei-Faktor-Authentifizierung konnte nicht deaktiviert werden.",
  "settingsShell.account.twoFactorEnabled":
    "Zwei-Faktor-Authentifizierung ist aktiviert.",
  "settingsShell.account.twoFactorLoadError":
    "Zwei-Faktor-Einstellungen konnten nicht geladen werden.",
  "settingsShell.account.twoFactorQrLabel":
    "QR-Code zur Zwei-Faktor-Einrichtung",
  "settingsShell.account.twoFactorSaved":
    "Zwei-Faktor-Authentifizierung aktiviert",
  "settingsShell.account.twoFactorScan":
    "Scanne diesen QR-Code mit deiner Authenticator-App und gib dann den angezeigten Code ein.",
  "settingsShell.account.twoFactorSetupError":
    "Zwei-Faktor-Einstellungen konnten nicht aktualisiert werden.",
  "settingsShell.account.twoFactorSetupTitle":
    "Zwei-Faktor-Authentifizierung einrichten",
  "settingsShell.account.uploading": "Wird hochgeladen...",
  "settingsShell.account.verifyAndEnable": "Bestätigen und aktivieren",
  "settingsShell.account.verifying": "Wird überprüft...",
  "settingsShell.account.voiceBatch": "Stapelverarbeitung",
  "settingsShell.account.voiceDescription":
    "Wähle, wie Spracheingaben transkribiert werden.",
  "settingsShell.account.voiceGoogleRealtime": "Google Echtzeit",
  "settingsShell.account.voiceInput": "Spracheingabe",
  "settingsShell.account.voiceLoadError":
    "Deine Einstellung für die Sprachtranskription konnte nicht geladen werden.",
  "settingsShell.account.voiceMacNative": "Mac nativ",
  "settingsShell.account.voiceSaveError":
    "Deine Einstellung für die Sprachtranskription konnte nicht gespeichert werden.",
  "settingsShell.account.yourData": "Deine Daten",
  "settingsShell.appFallbackName": "App",
  "settingsShell.appGroup.adminOnly":
    "Nur Inhaber und Admins können das ändern",
  "settingsShell.appGroup.automationsCreateTitle": "Was soll wann passieren?",
  "settingsShell.appGroup.defaultModel": "Standardmodell",
  "settingsShell.appGroup.defaultModelDescription":
    "Wird für neue Agent-Chats in {{app}} verwendet. Der Standard ist {{model}}.",
  "settingsShell.appGroup.defaultModelDescriptionUnset":
    "Wird für neue Agent-Chats in {{app}} verwendet.",
  "settingsShell.appGroup.defaultModelLoadError":
    "Das Standardmodell konnte nicht geladen werden.",
  "settingsShell.appGroup.defaultModelSaveError":
    "Das Standardmodell konnte nicht gespeichert werden. Versuche es erneut.",
  "settingsShell.appGroup.demoMode": "Demo-Modus",
  "settingsShell.appGroup.demoModeDescription":
    "Beispieldaten in diesem Browser für Präsentationen verwenden.",
  "settingsShell.appGroup.labsFootnote":
    "Diese neuen, instabilen Funktionen können Fehler enthalten.",
  "settingsShell.appGroup.labsHostDecided":
    "Diese Einstellung wird für dich festgelegt und kann hier nicht geändert werden.",
  "settingsShell.appGroup.labsLoadError":
    "Deine Labs konnten nicht geladen werden.",
  "settingsShell.appGroup.labsReadError":
    "Die gespeicherte Auswahl konnte nicht gelesen werden. Wähle Ein oder Aus, um sie erneut festzulegen.",
  "settingsShell.appGroup.labsSaveError":
    "{{lab}} konnte nicht geändert werden. Versuche es erneut.",
  "settingsShell.appGroup.labsShowAll": "Alle Labs-Funktionen anzeigen",
  "settingsShell.appGroup.labsUseDefault": "Standard verwenden",
  "settingsShell.appGroup.mcpAbout":
    "Verbinde {{app}} mit Claude, ChatGPT, Cursor oder einer anderen KI-App, die MCP unterstützt. Diese App kann dann in {{app}} für dich arbeiten. Sie sieht nur, was du sehen kannst.",
  "settingsShell.appGroup.mcpFootnote":
    "Tools, die der Agent selbst verwendet, findest du unter {{integrations}}.",
  "settingsShell.appGroup.newAutomation": "Neue Automatisierung",
  "settingsShell.appGroup.retry": "Erneut versuchen",
  "settingsShell.appGroup.thisBrowser": "Dieser Browser",
  "settingsShell.appGroup.useDefault": "Standard verwenden",
  "settingsShell.appGroup.whatsNewChip":
    "Updates für {{app}}. Jede App hat ein eigenes Änderungsprotokoll.",
  "settingsShell.appGroup.whatsNewEmpty": "Noch keine Updates.",
  "settingsShell.appGroup.whatsNewShowFewer": "Weniger Updates anzeigen",
  "settingsShell.appGroup.whatsNewViewAll": "Alle Updates anzeigen",
  "settingsShell.backToApp": "Zurück zu {{app}}",
  "settingsShell.breadcrumbLabel": "Brotkrümelnavigation",
  "settingsShell.builder.connect": "Builder.io verwenden",
  "settingsShell.builder.connected": "Verbunden",
  "settingsShell.builder.connectedTo": "Verbunden · {{space}}",
  "settingsShell.builder.connection": "Verbindung",
  "settingsShell.builder.disconnect": "Trennen",
  "settingsShell.builder.disconnecting": "Wird getrennt…",
  "settingsShell.builder.disconnectBody":
    "Das betrifft alle in {{org}}, die kein eigenes Konto verbunden haben.",
  "settingsShell.builder.disconnectFailed":
    "Builder.io konnte nicht getrennt werden.",
  "settingsShell.builder.disconnectTitle": "Builder.io trennen?",
  "settingsShell.builder.grantsFailed":
    "Der Verbindungsstatus ist nicht verfügbar. Versuche es erneut, um ihn zu prüfen.",
  "settingsShell.builder.setupStartFailed":
    "Das Builder.io-Setup konnte nicht gestartet werden. Aktualisiere diese Seite und versuche es erneut.",
  "settingsShell.builder.setupHostFailed":
    "Builder konnte in diesem Chat-Host nicht geöffnet werden. Öffne diese App in einem Browser-Tab und starte das Builder.io-Setup erneut (kostenloser Tarif verfügbar).",
  "settingsShell.builder.setupFailed":
    "Das Builder.io-Setup wurde nicht abgeschlossen. Versuche es erneut oder verwende eigene Schlüssel.",
  "settingsShell.builder.loss.defaultStops":
    "Chats stoppen, bis du einen Organisationsanbieter hinzufügst.",
  "settingsShell.builder.loss.defaultSwitches":
    "Das Standardmodell wechselt zu {{next}}.",
  "settingsShell.builder.loss.modelPicker":
    "Builder.io-Modelle verschwinden aus der Modellauswahl.",
  "settingsShell.builder.loss.serviceStops":
    "Funktioniert erst wieder, wenn ein anderer Anbieter eingerichtet ist.",
  "settingsShell.builder.loss.stops": "Funktioniert nicht mehr.",
  "settingsShell.builder.loss.uploadsFail":
    "Uploads schlagen fehl, bis du Speicher einrichtest.",
  "settingsShell.builder.manage": "Verwalten",
  "settingsShell.builder.needsReconnect": "Muss neu verbunden werden.",
  "settingsShell.builder.orgFallback": "deiner Organisation",
  "settingsShell.builder.orgNotConnectedAdmin":
    "Nicht verbunden. Nutze Builder.io, damit alle in {{org}} Zugriff erhalten.",
  "settingsShell.builder.orgNotConnectedMember":
    "Nicht verbunden. Ein Inhaber oder Admin kann Builder.io für alle aktivieren.",
  "settingsShell.builder.organization": "Organisation",
  "settingsShell.builder.personal": "Persönlich",
  "settingsShell.builder.personalConnected": "Verbunden. Nur du nutzt es.",
  "settingsShell.builder.personalConnectedOverOrg":
    "Verbunden. Nur du nutzt es, anstelle der Verbindung der Organisation.",
  "settingsShell.builder.personalConnectedTo":
    "Verbunden · {{space}}. Nur du nutzt es.",
  "settingsShell.builder.personalConnectedToOverOrg":
    "Verbunden · {{space}}. Nur du nutzt es, anstelle der Verbindung der Organisation.",
  "settingsShell.builder.personalNotConnected":
    "Nutze dein eigenes Builder.io-Konto. Nur du verwendest es.",
  "settingsShell.builder.personalRestricted":
    "Owner und Admins haben persönliche API-Schlüssel eingeschränkt.",
  "settingsShell.builder.personalRestrictedUnused":
    "Wird nicht genutzt, solange persönliche API-Schlüssel eingeschränkt sind.",
  "settingsShell.builder.reconnect": "Neu verbinden",
  "settingsShell.builder.retry": "Erneut versuchen",
  "settingsShell.builder.use.aiModel": "KI-Modell",
  "settingsShell.builder.use.aiModelDefaultNote":
    "Das Standardmodell, {{model}}.",
  "settingsShell.builder.use.aiModelNote":
    "Builder.io-Modelle sind in der Modellauswahl.",
  "settingsShell.builder.use.backgroundAgentsNote":
    "Nimmt Codeänderungen aus der Produktion vor.",
  "settingsShell.builder.use.browserAutomationNote":
    "Lässt den Agenten in der Produktion einen Browser nutzen.",
  "settingsShell.builder.use.designSystem": "Design-System-Intelligenz",
  "settingsShell.builder.use.designSystemNote":
    "Hält generierte Folien und Designs markenkonform.",
  "settingsShell.builder.use.embeddings": "Embeddings",
  "settingsShell.builder.use.embeddingsNote": "Suche in Brain.",
  "settingsShell.builder.use.fileStorageNote":
    "Neue Uploads werden bei Builder.io gespeichert.",
  "settingsShell.builder.use.images": "Bildgenerierung",
  "settingsShell.builder.use.imagesNote": "Slides und Design.",
  "settingsShell.builder.use.voice": "Spracheingabe",
  "settingsShell.builder.use.voiceNote": "Diktat in jeder App.",
  "settingsShell.builder.usedFor": "Verwendet für",
  "settingsShell.builder.usedForFootnote":
    "Unter {{link}} legst du fest, was über Builder.io läuft.",
  "settingsShell.builder.usedForLoadFailed":
    "Es konnte nicht geprüft werden, welche Dienste über Builder.io laufen.",
  "settingsShell.builder.whatHappens": "Was passiert",
  "settingsShell.channels.about.discord":
    "Starte den Agenten über Discord-Slash-Befehle.",
  "settingsShell.channels.about.email":
    "Schreib dem Agenten eine E-Mail, und er antwortet im selben Verlauf.",
  "settingsShell.channels.about.googleDocs":
    "Markiere den Agenten in Google-Docs-Kommentaren, um Antworten zu erhalten.",
  "settingsShell.channels.about.microsoftTeams":
    "Erwähne den Agenten in Microsoft Teams, und er antwortet in dieser Unterhaltung.",
  "settingsShell.channels.about.page":
    "Hier können Personen dem {{app}}-Agenten Nachrichten senden. Der Agent jeder App wird separat eingerichtet.",
  "settingsShell.channels.about.slack":
    "Erwähne den Agenten mit @ in einem Thread oder schreib ihm direkt, und er antwortet in diesem Thread.",
  "settingsShell.channels.about.telegram":
    "Chatte über einen Telegram-Bot mit deinem Agenten.",
  "settingsShell.channels.about.whatsapp":
    "Verbinde deinen Agenten mit WhatsApp Business.",
  "settingsShell.channels.action.manage": "Verwalten",
  "settingsShell.channels.action.manageAria": "{{platform}} verwalten",
  "settingsShell.channels.action.setUp": "Einrichten",
  "settingsShell.channels.action.setUpAria": "{{platform}} einrichten",
  "settingsShell.channels.action.view": "Ansehen",
  "settingsShell.channels.action.viewAria": "{{platform}} ansehen",
  "settingsShell.channels.agentIn": "Agent in {{platform}}",
  "settingsShell.channels.connection": "Verbindung",
  "settingsShell.channels.copyServiceAccountEmail":
    "E-Mail des Dienstkontos kopieren",
  "settingsShell.channels.copyWebhookUrl": "Webhook-URL kopieren",
  "settingsShell.channels.credentials": "Zugangsdaten",
  "settingsShell.channels.developerSite": "Entwicklerseite",
  "settingsShell.channels.documentation": "Dokumentation",
  "settingsShell.channels.empty": "In {{app}} sind keine Kanäle verfügbar.",
  "settingsShell.channels.information": "Informationen",
  "settingsShell.channels.loadFailed": "Kanäle konnten nicht geladen werden.",
  "settingsShell.channels.membersFootnote":
    "Nur Inhaber und Admins können Kanäle einrichten.",
  "settingsShell.channels.notFound":
    "Dieser Kanal ist in {{app}} nicht verfügbar.",
  "settingsShell.channels.open": "Öffnen",
  "settingsShell.channels.openDocs": "Dokumentation öffnen",
  "settingsShell.channels.registerWebhook": "Registrieren",
  "settingsShell.channels.removeCredentials.action": "Entfernen",
  "settingsShell.channels.removeCredentials.aria":
    "{{platform}}-Zugangsdaten entfernen",
  "settingsShell.channels.removeCredentials.body":
    "Das Entfernen dieser Workspace-Zugangsdaten kann dazu führen, dass der Agent in {{platform}} nicht mehr allen antwortet, es sei denn, die Bereitstellungsumgebung legt diese Schlüssel ebenfalls fest.",
  "settingsShell.channels.removeCredentials.personalBody":
    "Dadurch werden nur deine persönlichen Zugangsdaten für {{platform}} entfernt. Die Zugangsdaten anderer Nutzer und des Workspace bleiben unverändert.",
  "settingsShell.channels.removeCredentials.mixedBody":
    "Dadurch werden die ausgewählten gespeicherten Zugangsdaten für {{platform}} entfernt. Andere gespeicherte Zugangsdaten bleiben unverändert.",
  "settingsShell.channels.removeCredentials.confirm": "Entfernen",
  "settingsShell.channels.removeCredentials.failed":
    "Die Zugangsdaten konnten nicht entfernt werden.",
  "settingsShell.channels.removeCredentials.removing": "Wird entfernt…",
  "settingsShell.channels.removeCredentials.title":
    "{{platform}}-Zugangsdaten entfernen?",
  "settingsShell.channels.retry": "Erneut versuchen",
  "settingsShell.channels.setup.unreadable":
    "Ein gespeicherter Zugangswert ist nicht lesbar. Gib einen Ersatzwert ein.",
  "settingsShell.channels.setup.personalCredentialOnly":
    "Dadurch wird nur dein persönlicher Zugangswert ersetzt; die Zugangsdaten anderer bleiben unverändert.",
  "settingsShell.channels.setup.repairUnavailable":
    "Diese Zugangsdaten werden in einem anderen Einstellungsbereich verwaltet. Aktualisiere sie dort, bevor du diesen Kanal einrichtest.",
  "settingsShell.channels.setup.configurationUnavailable":
    "Einige gespeicherte Kanalzugangsdaten können nicht gelesen werden. Ersetze sie, bevor du diesen Kanal aktivierst.",
  "settingsShell.channels.setup.addToEnvironment":
    "In der Deployment-Umgebung hinzufügen",
  "settingsShell.channels.setup.body":
    "Füge diese Werte zu diesem Deployment hinzu und aktiviere den Kanal dann.",
  "settingsShell.channels.setup.close": "Schließen",
  "settingsShell.channels.setup.failed":
    "Die Variablen konnten nicht gespeichert werden.",
  "settingsShell.channels.setup.optional": "Optional",
  "settingsShell.channels.setup.replace": "Ersetzen",
  "settingsShell.channels.setup.replaceAria": "{{key}} ersetzen",
  "settingsShell.channels.setup.repairInOwnerSettings":
    "Ersetze diesen gespeicherten Zugangswert in den zugehörigen Integrationseinstellungen.",
  "settingsShell.channels.setup.save": "Speichern",
  "settingsShell.channels.setup.saveAndTurnOn": "Speichern und aktivieren",
  "settingsShell.channels.setup.saving": "Wird gespeichert…",
  "settingsShell.channels.setup.saved": "Gespeichert",
  "settingsShell.channels.setup.savedElsewhere":
    "Außerhalb der Kanäle-Seite gespeichert",
  "settingsShell.channels.setup.setInEnvironment":
    "In der Deployment-Umgebung festlegen",
  "settingsShell.channels.setup.stillMissing":
    "Einige erforderliche Variablen fehlen noch.",
  "settingsShell.channels.setup.title": "{{platform}} einrichten",
  "settingsShell.channels.shareDocumentsWith": "Dokumente freigeben für",
  "settingsShell.channels.state.notSetUp": "Nicht eingerichtet",
  "settingsShell.channels.state.off": "Aus",
  "settingsShell.channels.state.on": "An",
  "settingsShell.channels.state.unavailable": "Nicht verfügbar",
  "settingsShell.channels.status": "Status",
  "settingsShell.channels.toggleFailed":
    "{{platform}} konnte nicht aktualisiert werden.",
  "settingsShell.channels.turnOnAria": "{{platform}} aktivieren",
  "settingsShell.channels.unavailable":
    "{{platform}} ist in {{app}} nicht verfügbar.",
  "settingsShell.channels.webhookLocalOnly":
    "{{platform}} kann diese Adresse nicht erreichen. Öffne diese Seite über die öffentliche HTTPS-Adresse der App, um eine Webhook-URL zu erhalten.",
  "settingsShell.channels.webhookRegistered": "Registriert",
  "settingsShell.channels.webhookRegistration": "Webhook",
  "settingsShell.channels.webhookUrl": "Webhook-URL",
  "settingsShell.channels.category": "Kategorie",
  "settingsShell.channels.developer": "Entwickler",
  "settingsShell.channels.mentionAgent": "Den Agenten erwähnen",
  "settingsShell.channels.rowDescription": "{{about}} {{state}}.",
  "settingsShell.channels.separately":
    "Der Agent jeder App wird separat eingerichtet.",
  "settingsShell.channels.setUpLocked":
    "Nur Inhaber und Admins können das einrichten",
  "settingsShell.integrationDetail.access.none":
    "Es ist ein öffentlicher Server, du musst dich also nirgends anmelden.",
  "settingsShell.integrationDetail.access.oauth":
    "Der Agent handelt mit deinen {{name}}-Berechtigungen und sieht daher nur, was du sehen kannst.",
  "settingsShell.integrationDetail.access.token":
    "Der Agent nutzt das Zugriffstoken, das du hinzufügst, und sieht daher, was dieses Token sehen kann.",
  "settingsShell.integrationDetail.accessToken": "Zugriffstoken",
  "settingsShell.integrationDetail.addAccessToken": "Zugriffstoken hinzufügen",
  "settingsShell.integrationDetail.tokenCheckFailed":
    "Gespeichertes Zugriffstoken konnte nicht geprüft werden.",
  "settingsShell.integrationDetail.tokenCheckRetry": "Erneut versuchen",
  "settingsShell.integrationDetail.callout.adminNeeded":
    "Ein Admin muss das einrichten",
  "settingsShell.integrationDetail.callout.adminNeededBody":
    "Bitte einen Inhaber oder Admin in {{org}}, die Client-ID und das Secret für {{name}} hinzuzufügen. Danach kannst du dein eigenes Konto verbinden.",
  "settingsShell.integrationDetail.callout.beforeAnyone":
    "Bevor sich jemand verbinden kann",
  "settingsShell.integrationDetail.callout.beforeYouConnect":
    "Bevor du dich verbindest",
  "settingsShell.integrationDetail.callout.token":
    "Verbindet sich mit einem Zugriffstoken",
  "settingsShell.integrationDetail.callout.unavailable": "Noch nicht verfügbar",
  "settingsShell.integrationDetail.category": "Kategorie",
  "settingsShell.integrationDetail.connected": "{{name}} verbunden",
  "settingsShell.integrationDetail.copyServerUrl": "Server-URL kopieren",
  "settingsShell.integrationDetail.developer": "Entwickler",
  "settingsShell.integrationDetail.howToCreateToken":
    "So erstellst du ein Token",
  "settingsShell.integrationDetail.justMe": "Nur ich",
  "settingsShell.integrationDetail.notFound":
    "Diese Integration ist nicht im Katalog.",
  "settingsShell.integrationDetail.notFoundTitle": "Nicht gefunden",
  "settingsShell.integrationDetail.prompt.amplitude.1":
    "Wie haben sich die wöchentlich aktiven Nutzer diesen Monat entwickelt?",
  "settingsShell.integrationDetail.prompt.amplitude.2":
    "Erstelle einen Funnel von der Registrierung bis zur ersten Aufnahme",
  "settingsShell.integrationDetail.prompt.amplitude.3":
    "Welche Kohorten haben die beste Bindung?",
  "settingsShell.integrationDetail.prompt.apollo.1":
    "Finde Design-Leads bei Series-B-Startups",
  "settingsShell.integrationDetail.prompt.apollo.2":
    "Reichere diese Liste von E-Mail-Adressen an",
  "settingsShell.integrationDetail.prompt.apollo.3":
    "Füge diese Kontakte zur Q4-Sequenz hinzu",
  "settingsShell.integrationDetail.prompt.asana.1":
    "Was ist diese Woche für mich fällig?",
  "settingsShell.integrationDetail.prompt.asana.2":
    "Erstelle Aufgaben aus den Aufgaben dieser Aufnahme",
  "settingsShell.integrationDetail.prompt.asana.3":
    "Welche Projekte liegen hinter dem Zeitplan?",
  "settingsShell.integrationDetail.prompt.atlassian.1":
    "Erstelle ein Jira-Ticket aus den Aufgaben dieser Aufnahme",
  "settingsShell.integrationDetail.prompt.atlassian.2":
    "Was blockiert das Q4-Release?",
  "settingsShell.integrationDetail.prompt.atlassian.3":
    "Finde die Confluence-Seite zum Onboarding",
  "settingsShell.integrationDetail.prompt.box.1":
    "Finde den unterschriebenen Vertrag für Acme",
  "settingsShell.integrationDetail.prompt.box.2":
    "Teile den Ordner mit dem Q3-Bericht mit der Finanzabteilung",
  "settingsShell.integrationDetail.prompt.box.3":
    "Was hat sich diese Woche im Rechtsordner geändert?",
  "settingsShell.integrationDetail.prompt.canva.1":
    "Erstelle einen Social-Media-Post aus den Highlights dieser Aufnahme",
  "settingsShell.integrationDetail.prompt.canva.2":
    "Finde die Farben unseres Brand Kits",
  "settingsShell.integrationDetail.prompt.canva.3":
    "Exportiere die neueste Präsentation als PDF",
  "settingsShell.integrationDetail.prompt.cloudflare.1":
    "Welche DNS-Einträge zeigen auf {{host}}?",
  "settingsShell.integrationDetail.prompt.cloudflare.2":
    "Zeig Worker-Fehler der letzten Stunde",
  "settingsShell.integrationDetail.prompt.cloudflare.3":
    "Leere den Cache für diese URL",
  "settingsShell.integrationDetail.prompt.commonRoom.1":
    "Welche Unternehmen zeigen Kaufsignale?",
  "settingsShell.integrationDetail.prompt.commonRoom.2":
    "Wer bei Acme ist in unserer Community aktiv?",
  "settingsShell.integrationDetail.prompt.commonRoom.3":
    "Fasse die Aktivität unserer Top-Accounts zusammen",
  "settingsShell.integrationDetail.prompt.context7.1":
    "Zeig die aktuelle React-Router-Doku zu Loadern",
  "settingsShell.integrationDetail.prompt.context7.2":
    "Wie konfiguriere ich Drizzle-Migrationen?",
  "settingsShell.integrationDetail.prompt.context7.3":
    "Was ist neu im neuesten Tailwind-Release?",
  "settingsShell.integrationDetail.prompt.exa.1":
    "Finde aktuelle Artikel über agent-native Apps",
  "settingsShell.integrationDetail.prompt.exa.2":
    "Recherchiere Wettbewerber von {{app}}",
  "settingsShell.integrationDetail.prompt.exa.3":
    "Rufe diese Seite ab und fasse sie zusammen",
  "settingsShell.integrationDetail.prompt.figma.1":
    "Fasse die Komponenten in dieser Figma-Datei zusammen",
  "settingsShell.integrationDetail.prompt.figma.2":
    "Liste die Farbvariablen in unserem Designsystem auf",
  "settingsShell.integrationDetail.prompt.figma.3":
    "Beschreibe das Layout dieses Frames",
  "settingsShell.integrationDetail.prompt.fullstory.1":
    "Zeig Sitzungen, in denen jemand wütend auf Teilen geklickt hat",
  "settingsShell.integrationDetail.prompt.fullstory.2":
    "Fasse die Reibungspunkte auf der Preisseite zusammen",
  "settingsShell.integrationDetail.prompt.fullstory.3":
    "Wo springen Personen im Onboarding ab?",
  "settingsShell.integrationDetail.prompt.github.1":
    "Fasse die Pull Requests zusammen, die auf mein Review warten",
  "settingsShell.integrationDetail.prompt.github.2":
    "Finde Issues zu Slack-Linkvorschauen in agent-native",
  "settingsShell.integrationDetail.prompt.github.3":
    "Was hat sich diese Woche in packages/core geändert?",
  "settingsShell.integrationDetail.prompt.gitlab.1":
    "Welche Merge Requests sind heute in der CI fehlgeschlagen?",
  "settingsShell.integrationDetail.prompt.gitlab.2":
    "Fasse offene Issues mit dem Label bug zusammen",
  "settingsShell.integrationDetail.prompt.gitlab.3":
    "Welche Pipelines waren diese Woche am langsamsten?",
  "settingsShell.integrationDetail.prompt.gong.1":
    "Fasse mein letztes Gespräch mit Acme zusammen",
  "settingsShell.integrationDetail.prompt.gong.2":
    "Welche Einwände kamen diesen Monat auf?",
  "settingsShell.integrationDetail.prompt.gong.3":
    "Welche Deals erwähnen Bedenken zum Preis?",
  "settingsShell.integrationDetail.prompt.googleDocs.1":
    "@agent fasse die Kommentare in diesem Dokument zusammen",
  "settingsShell.integrationDetail.prompt.googleDocs.2":
    "@agent entwirf eine Antwort auf diesen Kommentar",
  "settingsShell.integrationDetail.prompt.googleDocs.3":
    "@agent mach aus diesen Notizen eine Checkliste",
  "settingsShell.integrationDetail.prompt.grafana.1":
    "Zeig die p95-API-Latenz des letzten Tages als Diagramm",
  "settingsShell.integrationDetail.prompt.grafana.2":
    "Finde Fehlerlogs von etwa 14 Uhr",
  "settingsShell.integrationDetail.prompt.grafana.3":
    "Welche Alerts wurden diese Woche ausgelöst?",
  "settingsShell.integrationDetail.prompt.granola.1":
    "Was haben wir im gestrigen Design-Review entschieden?",
  "settingsShell.integrationDetail.prompt.granola.2":
    "Liste meine offenen Aufgaben aus Meetings auf",
  "settingsShell.integrationDetail.prompt.granola.3":
    "Fasse meine Gespräche mit Acme zusammen",
  "settingsShell.integrationDetail.prompt.hubspot.1":
    "Verschiebe den Acme-Deal nach Closed won",
  "settingsShell.integrationDetail.prompt.hubspot.2":
    "Welche Deals stecken in der Verhandlung fest?",
  "settingsShell.integrationDetail.prompt.hubspot.3":
    "Protokolliere dieses Gespräch als Notiz beim Kontakt",
  "settingsShell.integrationDetail.prompt.intercom.1":
    "Fasse die heute offenen Unterhaltungen zusammen",
  "settingsShell.integrationDetail.prompt.intercom.2":
    "Finde Hilfeartikel zu SSO",
  "settingsShell.integrationDetail.prompt.intercom.3":
    "Wonach fragen Kunden diese Woche am häufigsten?",
  "settingsShell.integrationDetail.prompt.linear.1":
    "Erstelle ein Issue für die kaputte Slack-Vorschau und weise es mir zu",
  "settingsShell.integrationDetail.prompt.linear.2":
    "Was ist im aktuellen Zyklus noch offen?",
  "settingsShell.integrationDetail.prompt.linear.3":
    "Fasse die diese Woche gemeldeten Bugs zusammen",
  "settingsShell.integrationDetail.prompt.monday.1":
    "Was steht in diesem Sprint auf dem Design-Board?",
  "settingsShell.integrationDetail.prompt.monday.2":
    "Verschiebe dieses Element nach Done",
  "settingsShell.integrationDetail.prompt.monday.3":
    "Welche Elemente sind überfällig?",
  "settingsShell.integrationDetail.prompt.neon.1":
    "Erstelle einen Branch der Produktion zum Testen",
  "settingsShell.integrationDetail.prompt.neon.2":
    "Zeig die langsamsten Abfragen dieser Woche",
  "settingsShell.integrationDetail.prompt.neon.3":
    "Wie groß ist die Hauptdatenbank?",
  "settingsShell.integrationDetail.prompt.netlify.1":
    "Warum ist der letzte Deploy fehlgeschlagen?",
  "settingsShell.integrationDetail.prompt.netlify.2":
    "Welche Sites hatten diese Woche fehlgeschlagene Builds?",
  "settingsShell.integrationDetail.prompt.netlify.3":
    "Rolle auf den vorherigen Produktions-Deploy zurück",
  "settingsShell.integrationDetail.prompt.notion.1":
    "Finde unsere Onboarding-Checkliste",
  "settingsShell.integrationDetail.prompt.notion.2":
    "Fasse die Meeting-Notizen dieser Woche zusammen",
  "settingsShell.integrationDetail.prompt.notion.3":
    "Füge diese Aufgaben zum Team-Wiki hinzu",
  "settingsShell.integrationDetail.prompt.paypal.1":
    "Liste überfällige Rechnungen auf",
  "settingsShell.integrationDetail.prompt.paypal.2":
    "Fasse die Transaktionen dieses Monats zusammen",
  "settingsShell.integrationDetail.prompt.paypal.3":
    "Erstelle eine Rechnung für Acme",
  "settingsShell.integrationDetail.prompt.pylon.1":
    "Welche Accounts haben dringende offene Issues?",
  "settingsShell.integrationDetail.prompt.pylon.2":
    "Fasse das neueste Acme-Ticket zusammen",
  "settingsShell.integrationDetail.prompt.pylon.3":
    "Entwirf eine Antwort auf dieses Issue",
  "settingsShell.integrationDetail.prompt.semgrep.1":
    "Scanne packages/core nach Sicherheitsbefunden",
  "settingsShell.integrationDetail.prompt.semgrep.2":
    "Erkläre diesen Befund und wie man ihn behebt",
  "settingsShell.integrationDetail.prompt.semgrep.3":
    "Gibt es hartcodierte Secrets in diesem Repo?",
  "settingsShell.integrationDetail.prompt.sentry.1":
    "Was sind die häufigsten neuen Fehler seit dem gestrigen Deploy?",
  "settingsShell.integrationDetail.prompt.sentry.2":
    "Zeig den Stacktrace des häufigsten Absturzes",
  "settingsShell.integrationDetail.prompt.sentry.3":
    "Welches Release hat diesen Fehler eingeführt?",
  "settingsShell.integrationDetail.prompt.sigma.1":
    "Finde das Umsatz-Dashboard",
  "settingsShell.integrationDetail.prompt.sigma.2":
    "Was hat die MRR-Veränderung im letzten Monat verursacht?",
  "settingsShell.integrationDetail.prompt.sigma.3":
    "Erkläre die wichtigsten Kennzahlen dieses Workbooks",
  "settingsShell.integrationDetail.prompt.slack.1":
    "Fasse #design dieser Woche zusammen",
  "settingsShell.integrationDetail.prompt.slack.2":
    "Finde den Thread zur Preisänderung",
  "settingsShell.integrationDetail.prompt.slack.3":
    "Was hat Camila zum Launch gesagt?",
  "settingsShell.integrationDetail.prompt.stripe.1":
    "Wie viel Umsatz haben wir letzten Monat gemacht?",
  "settingsShell.integrationDetail.prompt.stripe.2":
    "Finde den Kunden zu dieser Rechnung",
  "settingsShell.integrationDetail.prompt.stripe.3":
    "Welche Abonnements konnten nicht verlängert werden?",
  "settingsShell.integrationDetail.prompt.supabase.1":
    "Wie viele Personen haben sich diese Woche registriert?",
  "settingsShell.integrationDetail.prompt.supabase.2":
    "Zeig das Schema der Tabelle recordings",
  "settingsShell.integrationDetail.prompt.supabase.3":
    "Welche Edge Functions sind heute fehlgeschlagen?",
  "settingsShell.integrationDetail.prompt.telegram.1":
    "Fasse die heutigen Aufnahmen zusammen",
  "settingsShell.integrationDetail.prompt.telegram.2":
    "Erinnere mich an das Review um 15 Uhr",
  "settingsShell.integrationDetail.prompt.telegram.3":
    "Teile den Link zur gestrigen Demo",
  "settingsShell.integrationDetail.prompt.vercel.1":
    "Warum ist der letzte Preview-Deploy fehlgeschlagen?",
  "settingsShell.integrationDetail.prompt.vercel.2":
    "Zeig die Logs des Produktions-Deployments",
  "settingsShell.integrationDetail.prompt.vercel.3":
    "Welche Domains zeigen auf dieses Projekt?",
  "settingsShell.integrationDetail.prompt.webflow.1":
    "Aktualisiere die Überschrift der Preisseite",
  "settingsShell.integrationDetail.prompt.webflow.2":
    "Liste die diese Woche veröffentlichten CMS-Einträge auf",
  "settingsShell.integrationDetail.prompt.webflow.3":
    "Welchen Seiten fehlen Meta-Beschreibungen?",
  "settingsShell.integrationDetail.prompt.whatsapp.1":
    "Was steht heute in meinem Kalender?",
  "settingsShell.integrationDetail.prompt.whatsapp.2":
    "Fasse die neueste Aufnahme zusammen",
  "settingsShell.integrationDetail.prompt.whatsapp.3":
    "Schick mir die Notizen aus dem Design-Review",
  "settingsShell.integrationDetail.prompt.zapier.1":
    "Poste neue Aufnahmen in #design in Slack",
  "settingsShell.integrationDetail.prompt.zapier.2":
    "Füge neue Anmeldungen zu unserem CRM hinzu",
  "settingsShell.integrationDetail.prompt.zapier.3":
    "Welche Zaps kannst du ausführen?",
  "settingsShell.integrationDetail.serverUrl": "Server-URL",
  "settingsShell.integrationDetail.setUp": "Einrichten",
  "settingsShell.integrationDetail.signIn": "Anmeldung",
  "settingsShell.integrationDetail.signInNone": "Keine",
  "settingsShell.integrationDetail.tokenHint.figma":
    "Erstelle in Figma ein persönliches Zugriffstoken und füge es dann hier ein.",
  "settingsShell.integrationDetail.tokenHint.github":
    "Erstelle in GitHub ein persönliches Zugriffstoken und füge es dann hier ein.",
  "settingsShell.integrationDetail.tokenHint.sentry":
    "Erstelle in Sentry ein Benutzer-Auth-Token und füge es dann hier ein.",
  "settingsShell.integrationDetail.tokenHint.zapier":
    "Erstelle in Zapier eine Verbindung und füge dann ihr Bearer-Token hier ein.",
  "settingsShell.integrationDetail.tokenPlaceholder":
    "Dein {{name}}-Token einfügen",
  "settingsShell.integrationDetail.who": "Wer es nutzen kann",
  "settingsShell.integrationDetail.whoMember":
    "Nur Inhaber und Admins können es mit {{org}} teilen.",
  "settingsShell.integrationDetail.whoOrgOnly":
    "Wird einmal für alle in {{org}} verbunden.",
  "settingsShell.integrationDetail.whoPersonal":
    "Jede Person verbindet ihr eigenes Konto.",
  "settingsShell.integrationDetail.whoShared":
    "Mit einer geteilten Verbindung können alle in {{org}} deinen Zugriff nutzen.",
  "settingsShell.clearSearch": "Suche löschen",
  "settingsShell.group.account": "Konto",
  "settingsShell.group.agent": "Agent",
  "settingsShell.group.connections": "Verbindungen",
  "settingsShell.group.organization": "Organisation",
  "settingsShell.interfaceLanguage": "Sprache der Oberfläche",
  "settingsShell.integrations.addCustom": "Eigene Integration hinzufügen",
  "settingsShell.integrations.builderDescription":
    "Modellzugriff, Browserautomatisierung, Dateispeicher und Workspace-Identität. Kostenloser Tarif verfügbar.",
  "settingsShell.integrations.builderStatusFailed":
    "Der Verbindungsstatus ist nicht verfügbar. Versuche es erneut, um ihn zu prüfen.",
  "settingsShell.integrations.builderDetailsUnavailable":
    "Einige gespeicherte Builder-Kontodaten konnten nicht gelesen werden.",
  "settingsShell.integrations.category.analytics": "Analytics",
  "settingsShell.integrations.category.design": "Design",
  "settingsShell.integrations.category.engineering": "Entwicklung",
  "settingsShell.integrations.category.finance": "Finanzen",
  "settingsShell.integrations.category.other": "Sonstiges",
  "settingsShell.integrations.category.productivity": "Produktivität",
  "settingsShell.integrations.category.sales": "Vertrieb",
  "settingsShell.integrations.category.support": "Support",
  "settingsShell.integrations.connectName": "{{name}} verbinden",
  "settingsShell.integrations.connectedEmptyDescription":
    "Verbinde unten ein Tool, dann kann der Agent es im Chat nutzen.",
  "settingsShell.integrations.connectedEmptyTitle": "Noch nichts verbunden",
  "settingsShell.integrations.footnote":
    "Diese Tools nutzt der Agent. Wie du {{app}} aus Claude, ChatGPT oder Cursor nutzt, siehst du unter {{link}}.",
  "settingsShell.integrations.moreActions": "Weitere Aktionen für {{name}}",
  "settingsShell.integrations.noResults":
    "Keine passenden Integrationen. Versuche einen anderen Namen.",
  "settingsShell.integrations.remove": "Entfernen",
  "settingsShell.integrations.removeFailed":
    "{{name}} konnte nicht entfernt werden.",
  "settingsShell.integrations.removePersonal":
    "Der Agent nutzt {{name}} dann nicht mehr für dich.",
  "settingsShell.integrations.removeTitle": "{{name}} entfernen?",
  "settingsShell.integrations.removeWorkspace":
    "Der Agent nutzt {{name}} dann für niemanden im Workspace mehr.",
  "settingsShell.integrations.removing": "Wird entfernt…",
  "settingsShell.integrations.retry": "Erneut versuchen",
  "settingsShell.integrations.seeMoreMany":
    "{{first}}, {{second}} und mehr ansehen",
  "settingsShell.integrations.seeMoreOne": "{{first}} ansehen",
  "settingsShell.integrations.seeMoreTwo": "{{first}} und {{second}} ansehen",
  "settingsShell.integrations.serversLoadFailed":
    "Deine verbundenen Integrationen konnten nicht geladen werden.",
  "settingsShell.learnings": "Erkenntnisse",
  "settingsShell.loading": "Einstellungen werden geladen",
  "settingsShell.navLabel": "Einstellungen",
  "settingsShell.noResults": "Keine passenden Einstellungen",
  "settingsShell.openNav": "Einstellungsmenü öffnen",
  "settingsShell.page.apiKeys": "API-Schlüssel",
  "settingsShell.page.appGeneral": "Allgemein",
  "settingsShell.page.approvals": "Genehmigungen",
  "settingsShell.page.apps": "Apps",
  "settingsShell.page.audit": "Audit-Protokoll",
  "settingsShell.page.auth": "Authentifizierung",
  "settingsShell.page.automations": "Automatisierungen",
  "settingsShell.page.channels": "Kanäle",
  "settingsShell.page.creativeContext": "Kreativer Kontext",
  "settingsShell.page.files": "Dateien",
  "settingsShell.page.infra": "Infrastruktur",
  "settingsShell.page.instructions": "Anweisungen",
  "settingsShell.page.integrations": "Integrationen",
  "settingsShell.page.labs": "Labs",
  "settingsShell.page.mcp": "MCP-Server",
  "settingsShell.page.members": "Mitglieder",
  "settingsShell.page.memory": "Gedächtnis",
  "settingsShell.page.model": "Modell",
  "settingsShell.page.notifications": "Benachrichtigungen",
  "settingsShell.page.orgGeneral": "Allgemein",
  "settingsShell.page.preferences": "Präferenzen",
  "settingsShell.page.profile": "Profil",
  "settingsShell.page.security": "Sicherheit",
  "settingsShell.page.skills": "Skills",
  "settingsShell.page.subAgents": "Sub-Agenten",
  "settingsShell.page.usage": "Nutzung",
  "settingsShell.page.whatsNew": "Neuigkeiten",
  "settingsShell.pagePending": "Noch nicht verfügbar",
  "settingsShell.resultsLabel": "Suchergebnisse in den Einstellungen",
  "settingsShell.search.appDefaultModel": "Standardmodell der App",
  "settingsShell.search.backgroundAgents": "Hintergrund-Agenten",
  "settingsShell.search.browserAutomation": "Browser-Automatisierung",
  "settingsShell.search.webSearch": "Websuche",
  "settingsShell.search.connectedAgents": "Verbundene Agenten",
  "settingsShell.search.database": "Datenbank",
  "settingsShell.search.defaultModel": "Standardmodell",
  "settingsShell.search.demoMode": "Demomodus",
  "settingsShell.search.email": "E-Mail",
  "settingsShell.search.fileUploads": "Datei-Uploads und Speicher",
  "settingsShell.search.hosting": "Hosting-Anbieter",
  "settingsShell.search.maxIterations": "Maximale Iterationen",
  "settingsShell.search.signInMethods": "Anmeldemethoden",
  "settingsShell.search.voiceTranscription": "Sprachtranskription",
  "settingsShell.searchPlaceholder": "Einstellungen durchsuchen",
  "settingsShell.unread": "Neu",
  "settingsResources.personal": "Persönlich",
  "settingsResources.organization": "Organisation",
  "settingsResources.fromDispatch": "Aus Dispatch",
  "settingsResources.readOnly": "Schreibgeschützt",
  "settingsResources.readOnlyHint": "Nur Inhaber und Admins können das ändern",
  "settingsResources.editInDispatch": "In Dispatch bearbeiten",
  "settingsResources.openDispatch": "Dispatch öffnen",
  "settingsResources.allApps": "Alle Apps",
  "settingsResources.allAppsHint": "Dispatch teilt das mit jeder App",
  "settingsResources.dispatchEmpty": "Nichts aus Dispatch geteilt",
  "settingsResources.loadFailed":
    "Diese Ressourcen konnten nicht geladen werden.",
  "settingsResources.moreActions": "Weitere Aktionen",
  "settingsResources.open": "Öffnen",
  "settingsResources.download": "Herunterladen",
  "settingsResources.remove": "Entfernen",
  "settingsResources.removeTitle": "{{name}} entfernen?",
  "settingsResources.removeFailed": "{{name}} konnte nicht entfernt werden.",
  "settingsResources.saveFailed": "{{name}} konnte nicht gespeichert werden.",
  "settingsResources.uploadFailed": "{{name}} konnte nicht hochgeladen werden.",
  "settingsResources.cancel": "Abbrechen",
  "settingsResources.save": "Speichern",
  "settingsResources.create": "Erstellen",
  "settingsResources.saving": "Wird gespeichert",
  "settingsResources.creating": "Wird erstellt",
  "settingsResources.removing": "Wird entfernt",
  "settingsResources.instructions.empty":
    "Sag dem Agenten, wie er mit dir arbeiten soll.",
  "settingsResources.instructions.emptyTitle": "Noch keine Anweisungen",
  "settingsResources.instructions.orgEmpty":
    "Noch keine Anweisungen für {{org}}",
  "settingsResources.instructions.add": "Anweisungen hinzufügen",
  "settingsResources.instructions.fieldLabel":
    "Wie soll der Agent mit dir arbeiten?",
  "settingsResources.instructions.placeholder":
    "Antworte kurz. Verwende metrische Einheiten.",
  "settingsResources.instructions.savedAs":
    "Wird als AGENTS.md in deinen persönlichen Ressourcen gespeichert.",
  "settingsResources.memory.empty":
    "Hier speichert der Agent, was er über dich lernt.",
  "settingsResources.memory.emptyTitle": "Noch keine Erinnerungen",
  "settingsResources.memory.orgEmpty": "Noch keine geteilten Erinnerungen",
  "settingsResources.memory.add": "Erinnerung hinzufügen",
  "settingsResources.learnings.empty":
    "Korrekturen, die du dem Agenten gibst, werden als Learnings gespeichert.",
  "settingsResources.learnings.emptyTitle": "Noch keine Learnings",
  "settingsResources.learnings.add": "Learning hinzufügen",
  "settingsResources.skills.empty":
    "Speichere einen Ablauf einmal, und der Agent kann ihn wiederverwenden.",
  "settingsResources.skills.emptyTitle": "Noch keine Skills",
  "settingsResources.skills.orgEmpty": "Noch keine geteilten Skills",
  "settingsResources.skills.add": "Skill hinzufügen",
  "settingsResources.skills.personalHint": "Nur du hast diese.",
  "settingsResources.skills.orgHint":
    "Mit allen bei {{org}} geteilt. Deine Schalter gelten nur für dich.",
  "settingsResources.skills.orgAdminHint":
    "Mit allen bei {{org}} geteilt. Als Admin legst du fest, wie jeder Skill für andere startet.",
  "settingsResources.skills.dispatchHint":
    "In Dispatch bewahrt dein Workspace Skills auf, die alle Apps teilen. Schaltest du hier einen aus, ändert sich nur {{app}}.",
  "settingsResources.skills.thisApp": "diese App",
  "settingsResources.skills.forEveryone": "Für alle",
  "settingsResources.skills.forYou": "Für dich",
  "settingsResources.skills.markRecommended": "Empfohlen",
  "settingsResources.skills.markRecommendedHint":
    "An, bis jemand ihn ausschaltet.",
  "settingsResources.skills.markOptional": "Optional",
  "settingsResources.skills.markOptionalHint":
    "Aus, bis jemand ihn einschaltet.",
  "settingsResources.skills.markRequired": "Pflicht",
  "settingsResources.skills.markRequiredHint":
    "Für alle an. Niemand kann ihn ausschalten oder eine eigene Version nutzen.",
  "settingsResources.skills.recommendedBy": "Empfohlen von {{org}}",
  "settingsResources.skills.requiredBy": "Pflicht bei {{org}}",
  "settingsResources.skills.requiredHidesOwn":
    "Nicht verwendet: {{org}} verlangt, dass alle die gemeinsame Version nutzen",
  "settingsResources.skills.optionalOff":
    "Optional: aus, bis du ihn einschaltest",
  "settingsResources.skills.optionalOn": "Optional: du hast ihn eingeschaltet",
  "settingsResources.skills.switchedOffOn": "Am {{date}} von dir ausgeschaltet",
  "settingsResources.skills.alwaysOn": "Immer an",
  "settingsResources.skills.requiredLockHint":
    "Pflicht bei {{org}}, daher immer an",
  "settingsResources.skills.dispatchClash":
    "Dispatch hat auch einen Skill {{name}}. Der Agent nutzt diesen und überspringt den aus Dispatch. Benenne einen um, um beide zu nutzen.",
  "settingsResources.skills.dispatchClashRequired":
    "Der Skill {{name}} aus Dispatch ist Pflicht, deshalb nutzt der Agent ihn und überspringt diesen. Benenne einen um, um beide zu nutzen.",
  "settingsResources.skills.choicesLoadFailed":
    "Es konnte nicht geladen werden, welche Skills für dich aktiv sind, deshalb sind die Schalter ausgeblendet. Lade die Seite neu, um es noch einmal zu versuchen.",
  "settingsResources.skills.requireChecking":
    "Es wird geprüft, wen das betrifft…",
  "settingsResources.skills.requireCountsFailed":
    "Es konnte nicht geprüft werden, wen das betrifft.",
  "settingsResources.skills.requireTitle": "{{name}} zur Pflicht machen?",
  "settingsResources.skills.makeRequired": "Zur Pflicht machen",
  "settingsResources.skills.switchFailed":
    "Deine Auswahl für {{name}} konnte nicht gespeichert werden.",
  "settingsResources.skills.markFailed":
    "Konnte nicht ändern, wie {{name}} für andere startet.",
  "settingsResources.skills.addForMe": "Für mich hinzufügen",
  "settingsResources.skills.addForEveryone": "Für alle hinzufügen",
  "settingsResources.skills.import.title": "Skill hinzufügen",
  "settingsResources.skills.import.intro":
    "Füge einen GitHub-Link oder den Text eines Skills ein, beschreibe, was du brauchst, oder lege seine Dateien hier ab.",
  "settingsResources.skills.import.boxLabel":
    "GitHub-Link, Skill-Text oder Beschreibung",
  "settingsResources.skills.import.boxPlaceholder":
    "https://github.com/owner/repo, eine SKILL.md oder was der Skill tun soll",
  "settingsResources.skills.import.hintGithub":
    "Listet die Skills unter diesem Link zur Auswahl auf.",
  "settingsResources.skills.import.hintSkill":
    "Zeigt den Skill, bevor er hinzugefügt wird.",
  "settingsResources.skills.import.hintDescription":
    "Der Agent schreibt aus dieser Beschreibung einen Skill.",
  "settingsResources.skills.import.dropHint":
    "Ordner, ZIP, Claude-.skill-Datei oder SKILL.md hier ablegen",
  "settingsResources.skills.import.chooseFiles": "Dateien auswählen",
  "settingsResources.skills.import.chooseFolder": "Ordner auswählen",
  "settingsResources.skills.import.cancel": "Abbrechen",
  "settingsResources.skills.import.findSkills": "Skills finden",
  "settingsResources.skills.import.preview": "Vorschau",
  "settingsResources.skills.import.askAgent": "Vom Agenten schreiben lassen",
  "settingsResources.skills.import.yourFiles": "deinen Dateien",
  "settingsResources.skills.import.pastedText": "dem eingefügten Text",
  "settingsResources.skills.import.found_one":
    "{{count}} Skill in {{source}} gefunden.",
  "settingsResources.skills.import.found_other":
    "{{count}} Skills in {{source}} gefunden.",
  "settingsResources.skills.import.noneFound":
    "Kein Skill in {{source}} gefunden. Ein Skill ist ein Ordner mit einer SKILL.md-Datei.",
  "settingsResources.skills.import.listLabel": "Gefundene Skills",
  "settingsResources.skills.import.files_one": "{{count}} Datei",
  "settingsResources.skills.import.files_other": "{{count}} Dateien",
  "settingsResources.skills.import.flagsIntro":
    "Lies die markierten Zeilen, bevor du hinzufügst. Sie können harmlos sein, aber ein Skill kann Anweisungen enthalten, die du nicht geschrieben hast.",
  "settingsResources.skills.import.flagHidden":
    "Versteckte Zeichen in {{path}}, Zeile {{line}}",
  "settingsResources.skills.import.flagOverride":
    "Text, der den Agenten anweist, seine Anweisungen zu ignorieren, in {{path}}, Zeile {{line}}",
  "settingsResources.skills.import.flagNetwork":
    "Ein Skript, das auf das Internet zugreift: {{path}}, Zeile {{line}}",
  "settingsResources.skills.import.skippedBinary_one":
    "{{count}} Datei übersprungen, die kein Text ist.",
  "settingsResources.skills.import.skippedBinary_other":
    "{{count}} Dateien übersprungen, die kein Text sind.",
  "settingsResources.skills.import.skippedOutside_one":
    "{{count}} Datei außerhalb eines Skills übersprungen.",
  "settingsResources.skills.import.skippedOutside_other":
    "{{count}} Dateien außerhalb eines Skills übersprungen.",
  "settingsResources.skills.import.back": "Zurück",
  "settingsResources.skills.import.added": "{{name}} hinzugefügt",
  "settingsResources.skills.import.addedMany_one":
    "{{count}} Skill hinzugefügt",
  "settingsResources.skills.import.addedMany_other":
    "{{count}} Skills hinzugefügt",
  "settingsResources.skills.import.empty":
    "Dort wurden keine Dateien gefunden.",
  "settingsResources.skills.import.oneZip":
    "Füge jeweils nur eine ZIP- oder .skill-Datei hinzu.",
  "settingsResources.skills.import.readFailed":
    "{{name}} konnte nicht gelesen werden.",
  "settingsResources.skills.import.timedOut":
    "Das Lesen hat zu lange gedauert. Versuche es noch einmal oder verlinke den Ordner eines einzelnen Skills.",
  "settingsResources.skills.import.tooManyFiles":
    "Das sind {{files}} Dateien, mehr als das Limit von 300.",
  "settingsResources.skills.import.tooLarge":
    "Diese Dateien sind zusammen {{size}} groß, mehr als das Limit von 10 MB.",
  "settingsResources.skills.import.connectGithub": "GitHub verbinden",
  "settingsResources.skills.flagged_one": "{{count}} Hinweis",
  "settingsResources.skills.flagged_other": "{{count}} Hinweise",
  "settingsResources.skills.flaggedHint":
    "Beim Hinzufügen markiert. Prüfe diese Zeilen, bevor du dich auf den Skill verlässt.",
  "settingsResources.skills.offFor_one": "Aus für {{off}} von {{count}} Person",
  "settingsResources.skills.offFor_other":
    "Aus für {{off}} von {{count}} Personen",
  "settingsResources.skills.onFor_one": "An für {{on}} von {{count}} Person",
  "settingsResources.skills.onFor_other":
    "An für {{on}} von {{count}} Personen",
  "settingsResources.skills.ownVersions_one":
    "{{count}} Person hat eine eigene Version",
  "settingsResources.skills.ownVersions_other":
    "{{count}} Personen haben eine eigene Version",
  "settingsResources.skills.requireTurnsBackOn_one":
    "Er wird für die {{count}} Person wieder eingeschaltet, die ihn ausgeschaltet hat.",
  "settingsResources.skills.requireTurnsBackOn_other":
    "Er wird für die {{count}} Personen wieder eingeschaltet, die ihn ausgeschaltet haben.",
  "settingsResources.skills.requireTurnsOn_one":
    "Er wird für die {{count}} Person eingeschaltet, die ihn noch nicht eingeschaltet hatte.",
  "settingsResources.skills.requireTurnsOn_other":
    "Er wird für die {{count}} Personen eingeschaltet, die ihn noch nicht eingeschaltet hatten.",
  "settingsResources.skills.requireOwnVersions_one":
    "Die {{count}} Person mit eigener Version bekommt stattdessen den Text von {{org}}. Ihre Version bleibt erhalten und kommt zurück, wenn du das später änderst.",
  "settingsResources.skills.requireOwnVersions_other":
    "Die {{count}} Personen mit eigener Version bekommen stattdessen den Text von {{org}}. Ihre Versionen bleiben erhalten und kommen zurück, wenn du das später änderst.",
  "settingsResources.skills.requireOwnVersionsDispatch_one":
    "Die {{count}} Person mit eigener Version bekommt stattdessen den Text von Dispatch. Ihre Version bleibt erhalten und kommt zurück, wenn du das später änderst.",
  "settingsResources.skills.requireOwnVersionsDispatch_other":
    "Die {{count}} Personen mit eigener Version bekommen stattdessen den Text von Dispatch. Ihre Versionen bleiben erhalten und kommen zurück, wenn du das später änderst.",
  "settingsResources.files.empty":
    "Füge eine Datei hinzu, um deinem Agenten mehr Kontext zu geben.",
  "settingsResources.files.emptyTitle": "Noch keine Dateien",
  "settingsResources.files.orgEmpty": "Noch keine geteilten Dateien",
  "settingsResources.files.add": "Datei hinzufügen",
  "settingsResources.files.upload": "Datei hochladen",
  "settingsResources.files.create": "Datei erstellen",
  "settingsInfra.setup": "Einrichtung",
  "settingsInfra.services": "Dienste",
  "settingsInfra.environment": "Umgebung",
  "settingsInfra.builderConnected":
    "Verbunden. Die Credits deines Kontos betreiben jeden Dienst mit Builder.io.",
  "settingsInfra.builderNotConnected":
    "Nicht verbunden. Richte jeden Dienst selbst ein oder nutze Builder.io, um deine Kontocredits einzusetzen.",
  "settingsInfra.builderOverrideDescription":
    "Ein Deployment-Fallback ist verfügbar. Nutze dein eigenes Builder.io-Konto, um ihn zu überschreiben.",
  "settingsInfra.builderStorageHint":
    "Objektspeicher bewahrt hochgeladene Dateien dauerhaft auf und hält ihre URLs im gesamten Thread wiederverwendbar. Nutze Builder.io oder den S3-kompatiblen Bucket unten.",
  "settingsInfra.storageBuilderGrantMissing":
    "Builder.io ist verbunden, kann aber noch keine hochgeladenen Dateien speichern. Autorisiere Builder.io erneut für Uploads oder richte unten einen Bucket ein.",
  "settingsInfra.storageBuilderStatusUnknown":
    "Die Upload-Berechtigung von Builder.io konnte nicht geprüft werden. Versuche es erneut oder richte unten einen Bucket ein.",
  "settingsInfra.reconnectBuilderUploads": "Upload-Zugriff gewähren",
  "settingsInfra.builderUnknown":
    "Die Builder.io-Verbindung konnte nicht geprüft werden.",
  "settingsInfra.manage": "Verwalten",
  "settingsInfra.connect": "Verbinden",
  "settingsInfra.connecting": "Wird verbunden…",
  "settingsInfra.setUp": "Einrichten",
  "settingsInfra.view": "Ansehen",
  "settingsInfra.retry": "Erneut versuchen",
  "settingsInfra.close": "Schließen",
  "settingsInfra.cancel": "Abbrechen",
  "settingsInfra.save": "Speichern",
  "settingsInfra.saving": "Wird gespeichert…",
  "settingsInfra.required": "Erforderlich",
  "settingsInfra.recommended": "Empfohlen",
  "settingsInfra.optional": "Optional",
  "settingsInfra.builderRecommended":
    "Betreibe alle Dienste unten mit den Credits deines Builder.io-Kontos. Kostenloser Tarif verfügbar.",
  "settingsInfra.builderOnly": "Nur mit Builder.io",
  "settingsInfra.rowDescription": "{{source}} · {{use}}",
  "settingsInfra.notSetUp": "Nicht eingerichtet",
  "settingsInfra.availableWithBuilder": "Verfügbar mit Builder.io",
  "settingsInfra.loadFailed": "Konnte nicht geladen werden.",
  "settingsInfra.aiModel": "KI-Modell",
  "settingsInfra.useEveryApp": "Jede App",
  "settingsInfra.storageBucket": "{{provider}}, Bucket {{bucket}}",
  "settingsInfra.useUploads": "Uploads in jeder App",
  "settingsInfra.storageTitle": "Dateispeicher",
  "settingsInfra.storageIntro":
    "Neue Uploads landen in deinem Bucket. Vorhandene Dateien bleiben, wo sie sind.",
  "settingsInfra.voice": "Spracheingabe",
  "settingsInfra.images": "Bildgenerierung",
  "settingsInfra.embeddings": "Embeddings",
  "settingsInfra.useVoice": "Diktieren in jeder App",
  "settingsInfra.useImages": "Slides und Design",
  "settingsInfra.useEmbeddings": "Suche in Brain",
  "settingsInfra.whyVoice":
    "Wandelt Sprache in Text um. Tippen funktioniert auch ohne.",
  "settingsInfra.whyImages": "Erzeugt Bilder für Folien und Designs.",
  "settingsInfra.whyEmbeddings":
    "Verbessert die semantische Suche. Die Stichwortsuche funktioniert auch ohne.",
  "settingsInfra.semanticSearch": "Semantische Suche",
  "settingsInfra.semanticSearchOn":
    "Findet Seiten nach Bedeutung und nach Wörtern. Seitentext und Suchanfragen gehen an den Embeddings-Anbieter.",
  "settingsInfra.semanticSearchOff":
    "Aus. Die Suche findet nur Wörter, und kein Seitentext geht an den Embeddings-Anbieter.",
  "settingsInfra.semanticSearchUnknown":
    "Konnte nicht lesen, ob die semantische Suche an ist.",
  "settingsInfra.semanticSearchTurnedOn":
    "Die semantische Suche ist an. Vorhandene Seiten werden im Hintergrund indexiert.",
  "settingsInfra.semanticSearchTurnedOff":
    "Die semantische Suche ist aus. Gespeicherte Seitenvektoren wurden gelöscht.",
  "settingsInfra.semanticSearchSaveFailed":
    "Die semantische Suche konnte nicht geändert werden.",
  "settingsInfra.designSystem": "Design-System-Intelligenz",
  "settingsInfra.whyDesignSystem":
    "Hält generierte Folien und Designs markenkonform.",
  "settingsInfra.whyBackground": "Nimmt Codeänderungen aus der Produktion vor.",
  "settingsInfra.whyBrowser":
    "Lässt den Agenten in der Produktion einen Browser nutzen.",
  "settingsInfra.whyWebSearch":
    "Findet aktuelle öffentliche Informationen und offizielle Dokumentation.",
  "settingsInfra.provider": "Anbieter",
  "settingsInfra.keyOrg": "Nutzt den {{provider}}-Schlüssel der Organisation.",
  "settingsInfra.manageKey": "Schlüssel verwalten",
  "settingsInfra.keyPersonal":
    "Dein {{provider}}-Schlüssel ist persönlich. Dienste brauchen einen Schlüssel der Organisation.",
  "settingsInfra.keyNone":
    "Dienste nutzen Schlüssel der Organisation, und es gibt noch keinen {{provider}}-Schlüssel.",
  "settingsInfra.keyUnavailable":
    "Der {{provider}}-Schlüssel der Organisation konnte nicht geprüft werden.",
  "settingsInfra.useBuilder": "Builder.io verwenden",
  "settingsInfra.addNamed": "{{provider}} hinzufügen",
  "settingsInfra.serviceSaved": "{{service}} nutzt jetzt {{provider}}.",
  "settingsInfra.serviceSaveFailed":
    "{{service}} konnte nicht geändert werden.",
  "settingsInfra.reindex":
    "Indiziere Brain neu, damit die semantische Suche vorhandene Einträge abdeckt.",
  "settingsInfra.variables": "Erforderliche Variablen",
  "settingsInfra.databaseHosted":
    "{{name}}, auf deinem Host festgelegt. Alle Apps teilen sie.",
  "settingsInfra.databaseHostedSingle": "{{name}}, auf deinem Host festgelegt.",
  "settingsInfra.databaseLocal":
    "{{name}} auf diesem Computer. Lege DATABASE_URL auf deinem Host fest, bevor du deployst.",
  "settingsInfra.databaseMissing":
    "Nicht festgelegt. Lege DATABASE_URL auf deinem Host fest.",
  "settingsInfra.hostingWorkspace":
    "{{host}}. Der Workspace stellt jede App unter ihrer eigenen Adresse bereit.",
  "settingsInfra.hostingSingle": "{{host}}, unter {{address}}.",
  "settingsInfra.hostingPlain": "{{host}}.",
  "settingsInfra.hostOwnServer": "Dein eigener Server",
  "settingsInfra.hostThisComputer": "Dieser Computer",
  "settingsInfra.variablesSet": "{{keys}} sind auf deinem Host festgelegt.",
  "settingsInfra.variablesMissing": "Lege {{keys}} auf deinem Host fest.",
  "settingsInfra.dbConnected": "Verbunden",
  "settingsInfra.dbLocal": "Auf diesem Computer",
  "settingsInfra.notSet": "Nicht festgelegt",
  "settingsInfra.set": "Festgelegt",
  "settingsInfra.dbIntro":
    "Jede App liest die Datenbank vor dem Start, deshalb wird sie einmal auf deinem Host festgelegt. So wechselst du zu einer anderen Datenbank:",
  "settingsInfra.dbStep1":
    "Erstelle eine Postgres-Datenbank bei Neon, Supabase oder einem anderen Postgres-Host.",
  "settingsInfra.dbStep2":
    "Setze {{key}} in der Umgebung deines Hosts auf ihren Verbindungsstring.",
  "settingsInfra.dbStep3":
    "Stelle neu bereit. Migrationen laufen während des Deployments.",
  "settingsInfra.dbOwn":
    "Um einer App eine eigene Datenbank zu geben, setze ihre eigene Variable, etwa {{key}}.",
  "settingsInfra.hostIntroWorkspace":
    "Der Workspace stellt jede App bereit, jede unter ihrer eigenen Adresse. So hostest du bei Vercel, Cloudflare oder auf deinem eigenen Server:",
  "settingsInfra.hostIntro":
    "So hostest du bei Vercel, Cloudflare oder auf deinem eigenen Server:",
  "settingsInfra.hostStep1":
    "Wähle das Ziel mit {{key}}, etwa vercel, cloudflare_module oder node.",
  "settingsInfra.hostStep2":
    "Gib dem neuen Host dieselbe Umgebung, einschließlich {{keys}}.",
  "settingsInfra.hostStep3":
    "Stelle bereit. Bei einem Workspace baut das jede App und gibt den Befehl zum Veröffentlichen aus:",
  "settingsInfra.envIntro":
    "Jede App liest diese Werte vor dem Start. Lege sie einmal auf deinem Host fest und stelle dann neu bereit.",
  "settingsInfra.varDatabaseUrl": "Dein Postgres-Verbindungsstring.",
  "settingsInfra.varA2a":
    "Lässt die Apps in diesem Workspace einander aufrufen. In einem Workspace signiert er auch Anmeldesitzungen, wenn BETTER_AUTH_SECRET nicht festgelegt ist.",
  "settingsInfra.varBetterAuth":
    "Signiert Anmeldesitzungen. Verwende mindestens 32 zufällige Zeichen.",
  "settingsInfra.varAppUrl":
    "Nur nötig, wenn der Host der App ihre öffentliche URL nicht mitteilen kann.",
  "settingsInfra.varEncryption":
    "Verschlüsselt die in den Einstellungen gespeicherten Schlüssel. Ohne ihn leitet der Workspace einen aus A2A_SECRET ab.",
  "settingsInfra.varEncryptionSingle":
    "Verschlüsselt die in den Einstellungen gespeicherten Schlüssel. Ohne ihn leitet die App einen aus BETTER_AUTH_SECRET ab.",
  "settingsInfra.varWeak": "Zu kurz. Verwende mindestens 32 zufällige Zeichen.",
  "settingsInfra.varWeakLabel": "Zu kurz",
  "settingsInfra.generateSecret": "So erzeugst du ein Secret:",
  "settingsInfra.copy": "Kopieren",
  "settingsInfra.copied": "Kopiert",
  "settingsInfra.copyFailed": "Kopieren fehlgeschlagen.",
  "settingsApiKeys.addKey": "Schlüssel hinzufügen",
  "settingsApiKeys.adding": "Wird hinzugefügt…",
  "settingsApiKeys.availableTo": "Verfügbar für",
  "settingsApiKeys.deleteKey": "Schlüssel löschen",
  "settingsApiKeys.deleting": "Wird gelöscht…",
  "settingsApiKeys.deleteTitle": "{{name}} löschen?",
  "settingsApiKeys.everyoneIn": "Alle in {{org}}",
  "settingsApiKeys.getKey": "Schlüssel erhalten",
  "settingsApiKeys.hideKeys": "Schlüssel ausblenden",
  "settingsApiKeys.justMe": "Nur ich",
  "settingsApiKeys.keyAdded": "Schlüssel hinzugefügt",
  "settingsApiKeys.keyDeleted": "Schlüssel gelöscht",
  "settingsApiKeys.loadFailed": "Deine Schlüssel konnten nicht geladen werden.",
  "settingsApiKeys.manageKey": "{{name}} verwalten",
  "settingsApiKeys.managedKeys": "Von Integrationen verwaltet",
  "settingsApiKeys.managedName": "{{owner}} verwaltet diesen Schlüssel.",
  "settingsApiKeys.managedTooltip":
    "Von {{owner}} erstellt und rotiert. Trenne die Verbindung dort.",
  "settingsApiKeys.membersLocked":
    "Nur Inhaber und Admins können Schlüssel mit {{org}} teilen.",
  "settingsApiKeys.modelFootnote":
    "Um deinen eigenen Modellanbieter zu nutzen, {{link}}.",
  "settingsApiKeys.modelFootnoteLink": "füge ihn unter Modell hinzu",
  "settingsApiKeys.name": "Name",
  "settingsApiKeys.noKeys": "Noch keine Schlüssel",
  "settingsApiKeys.noKeysDescription":
    "Füge einen Schlüssel hinzu, damit deine Apps und der Agent einen Dienst erreichen.",
  "settingsApiKeys.orgKeys": "Organisationsschlüssel",
  "settingsApiKeys.providerInModel": "Füge {{provider}} unter {{link}} hinzu.",
  "settingsApiKeys.replaceTitle": "{{name}} ersetzen",
  "settingsApiKeys.replaceValue": "Wert ersetzen",
  "settingsApiKeys.saving": "Wird gespeichert…",
  "settingsApiKeys.showKeys_one": "{{count}} Schlüssel anzeigen",
  "settingsApiKeys.showKeys_other": "{{count}} Schlüssel anzeigen",
  "settingsApiKeys.test": "Testen",
  "settingsApiKeys.testPassed": "Der gespeicherte Wert funktioniert.",
  "settingsApiKeys.usedBy": "Verwendet von {{link}}",
  "settingsApiKeys.value": "Wert",
  "settingsApiKeys.valueReplaced": "Wert ersetzt",
  "settingsApiKeys.yourKeys": "Deine Schlüssel",
  "settingsModel.addEndpoint": "Endpunkt-URL hinzufügen",
  "settingsModel.addNamed": "{{provider}} hinzufügen",
  "settingsModel.addProvider": "Anbieter hinzufügen",
  "settingsModel.adding": "Wird hinzugefügt",
  "settingsModel.affectsOrg": "Das betrifft alle in {{org}}.",
  "settingsModel.affectsYou": "Das betrifft nur dich.",
  "settingsModel.allApps": "Alle Apps",
  "settingsModel.apiKey": "API-Schlüssel",
  "settingsModel.builderConnected": "Verbunden · {{space}}",
  "settingsModel.builderConnectedPlain": "Verbunden",
  "settingsModel.builderOrgNotConnectedAdmin":
    "Nicht verbunden. Nutze Builder.io, damit alle in {{org}} Zugriff erhalten.",
  "settingsModel.builderOrgNotConnectedMember":
    "Nicht verbunden. Ein Inhaber oder Admin kann Builder.io für alle aktivieren.",
  "settingsModel.builderPersonalConnect":
    "Nutze dein eigenes Builder.io-Konto, um auf dessen Credits zuzugreifen.",
  "settingsModel.builderPersonalInsteadOfOrg":
    "Nutze dein eigenes Builder.io-Konto statt der Verbindung der Organisation.",
  "settingsModel.builderPersonalOverOrg":
    "Verbunden · {{space}}. Wird statt der Verbindung der Organisation verwendet.",
  "settingsModel.builderPersonalOverOrgPlain":
    "Verbunden. Wird statt der Verbindung der Organisation verwendet.",
  "settingsModel.builderOrgOverPersonal":
    "Verbunden. Stattdessen wird die Verbindung der Organisation verwendet.",
  "settingsModel.builderUnknown":
    "Die Builder.io-Verbindung konnte nicht geprüft werden.",
  "settingsModel.cancel": "Abbrechen",
  "settingsModel.change": "Ändern",
  "settingsModel.chatgptConnected": "Verbunden",
  "settingsModel.chatgptDescription":
    "Nutze berechtigte OpenAI-Modelle mit deinem ChatGPT-Plan.",
  "settingsModel.chatgptPopupBlocked":
    "Erlaube Pop-ups für diese Website und versuche es dann erneut.",
  "settingsModel.chatgptTitle": "Zugriff auf den ChatGPT-Plan",
  "settingsModel.chatgptAddAccount": "Weiteres Konto hinzufügen",
  "settingsModel.chatgptConnecting": "Wird verbunden…",
  "settingsModel.chatgptContinue": "Mit ChatGPT fortfahren",
  "settingsModel.chatgptDisconnect": "Trennen",
  "settingsModel.chatgptDisconnectTitle": "ChatGPT trennen?",
  "settingsModel.chatgptDisconnectDescription":
    "{{account}} wird von dieser App abgemeldet und der Agent verwendet deinen ChatGPT-Plan nicht mehr. Du kannst dich jederzeit wieder anmelden.",
  "settingsModel.chatgptDisconnecting": "Wird getrennt…",
  "settingsModel.chatgptRemoveLegacySignIn": "Alte ChatGPT-Anmeldung entfernen",
  "settingsModel.chatgptLegacySignInDetails":
    "Eine ältere ChatGPT-Anmeldung ist hier gespeichert. Der offizielle Ablauf kann sie nicht verwenden.",
  "settingsModel.chatgptManageAccess": "In ChatGPT verwalten",
  "settingsModel.chatgptRemoteRevocationUnconfirmed":
    "Hier getrennt. Der Zugriff kann in ChatGPT weiterhin aktiv sein.",
  "settingsModel.chatgptLocalOnly":
    "Open-Source-Apps kannst du selbstständig nutzen, wenn du sie lokal mit einem Loopback-Callback startest; ein Partnerantrag ist nicht nötig. Gehostete Apps auf *.agent-native.com benötigen die Freigabe des Betreibers und einen gehosteten Callback.",
  "settingsModel.chatgptPersonalScopeOnly":
    "Verwende den ChatGPT-Planzugriff mit einem persönlichen Konto. Setze in der lokalen Entwicklung access.autoCreateDefaultOrg vor der Anmeldung auf false.",
  "settingsModel.chatgptScopeUnresolved":
    "Die App konnte den Kontobereich nicht bestätigen. Schließe die lokale Einrichtung ab und lade die Einstellungen neu.",
  "settingsModel.chatgptNoDirectUse":
    "Verbinde dich erneut und erlaube den direkten Modellzugriff, um dieses ChatGPT-Konto zu verwenden.",
  "settingsModel.chatgptReconnect": "Erneut verbinden",
  "settingsModel.chatgptSelectAccount": "ChatGPT-Konto",
  "settingsModel.chatgptUsageLimit":
    "Das Nutzungslimit deines ChatGPT-Plans ist erreicht.",
  "settingsModel.t3CodeTitle": "T3 Code",
  "settingsModel.t3CodeDescription":
    "Markiere Claude Code und Codex in Kommentaren. Sie laufen mit deinen eigenen Plänen auf deinem Computer, über T3 Code.",
  "settingsModel.t3CodeConnect": "Verbinden",
  "settingsModel.t3CodeReadOnly": "Nur lesen",
  "settingsModel.t3CodeCanStart": "Kann Threads starten",
  "settingsModel.t3CodeReadOnlyHint":
    "Mit „Nur lesen“ lassen sich keine Threads starten. Verbinde dich neu und wähle Supervised oder höher, damit deine Agenten antworten können.",
  "settingsModel.t3CodeNoAgents":
    "In T3 Code ist weder Claude Code noch Codex angemeldet.",
  "settingsModel.t3CodeSignInAgain":
    "T3 bittet dich am {{date}}, dich erneut anzumelden.",
  "settingsModel.t3CodeReconnectHint":
    "T3 Code hat diese Anmeldung beendet. Verbinde dich neu, um deine Agenten wieder zu markieren.",
  "settingsModel.t3CodeUnreachable":
    "T3 Code ist nicht erreichbar. Prüfe, ob es läuft und T3 Connect für diesen Computer an ist.",
  "settingsModel.t3CodeDialogTitle": "T3 Code verbinden",
  "settingsModel.t3CodeDialogDescription":
    "Deine Markierungen gehen an T3 Code auf deinem Computer. Deine Anmeldungen bei Claude Code und Codex bleiben dort; diese App sieht sie nie.",
  "settingsModel.t3CodeDialogStep1":
    "Öffne auf dem Computer, auf dem deine Agents laufen sollen, in T3 Code Settings › Sharing & access, wähle Use in another app (MCP), dann Something else…, und kopiere die URL.",
  "settingsModel.t3CodeDialogStep2":
    "Füge sie hier ein. T3 Connect muss an sein, damit diese App deinen Computer erreicht.",
  "settingsModel.t3CodeAddressLabel": "MCP-URL von T3 Code",
  "settingsModel.t3CodeAccessHint":
    "Danach fragt T3 Code, was diese App darf. Wähle Supervised oder höher, damit deine Agenten antworten können.",
  "settingsModel.t3CodeContinue": "Weiter zu T3 Code",
  "settingsModel.t3CodeChecking": "Wird geprüft…",
  "settingsModel.t3CodeAddressHttp":
    "Nutze die https-Adresse von T3 Connect. Mit einer einfachen http-Adresse lässt sich die Anmeldung nicht abschließen.",
  "settingsModel.t3CodeAddressInvalid":
    "Das ist keine Webadresse. Kopiere sie in T3 Code mit Copy MCP URL.",
  "settingsModel.t3CodeAddressNotMcp":
    "Die Adresse sollte auf /mcp enden. Kopiere sie in T3 Code mit Copy MCP URL.",
  "settingsModel.t3CodeAddressUnreachable":
    "T3 Code ist unter dieser Adresse nicht erreichbar. Schalte in T3 Code T3 Connect für diesen Computer ein und nutze die Adresse aus Copy MCP URL.",
  "settingsModel.t3CodeDisconnectTitle": "T3 Code trennen?",
  "settingsModel.t3CodeDisconnectDescription":
    "Claude Code und Codex verschwinden aus deinem @-Menü, und T3 Code wird gebeten, diese Anmeldung zu beenden. Du kannst dich jederzeit wieder verbinden.",
  "settingsModel.checkAgain": "Erneut prüfen",
  "settingsModel.checkedJustNow": "Gerade eben geprüft.",
  "settingsModel.checkedOn": "Geprüft am {{date}}.",
  "settingsModel.checking": "Dein Schlüssel wird bei {{provider}} geprüft",
  "settingsModel.checkingEndpoint": "Der Endpunkt wird geprüft",
  "settingsModel.checkingOllama": "Installierte Modelle werden geprüft…",
  "settingsModel.checkingSaved": "Der gespeicherte Schlüssel wird geprüft",
  "settingsModel.chooseModel": "Modell auswählen",
  "settingsModel.clear": "Leeren",
  "settingsModel.defaultModelDescription":
    "Wird in jeder App verwendet, sofern die App kein eigenes festlegt.",
  "settingsModel.defaultModelNeedsProvider":
    "Füge einen Anbieter hinzu, um ein Standardmodell auszuwählen.",
  "settingsModel.disconnect": "Trennen",
  "settingsModel.effectDefaultStops":
    "Chats stoppen, bis ein anderer Anbieter eingerichtet ist.",
  "settingsModel.effectDefaultSwitches":
    "Das Standardmodell wechselt zu {{next}}.",
  "settingsModel.effectKeepsOrg":
    "Funktioniert weiter mit dem Schlüssel der Organisation.",
  "settingsModel.effectKeepsVault":
    "Funktioniert weiter mit dem Vault-Schlüssel.",
  "settingsModel.effectKeepsWorkspace":
    "Funktioniert weiter mit dem Workspace-Schlüssel.",
  "settingsModel.effectModelsLeave":
    "{{provider}}-Modelle verschwinden aus der Modellauswahl.",
  "settingsModel.emptyAskAdmin":
    "Bitte einen Inhaber oder Admin, einen hinzuzufügen.",
  "settingsModel.emptyDescription":
    "Der Agent braucht einen Anbieter, um zu antworten.",
  "settingsModel.emptyDescriptionBuilder":
    "Der Agent braucht einen Anbieter, um zu antworten. Wir empfehlen Builder.io für Modellzugriff, Browserautomatisierung, Dateispeicher und Workspace-Identität. Kostenloser Tarif verfügbar.",
  "settingsModel.emptyTitle": "Modellanbieter hinzufügen",
  "settingsModel.endpointFirst": "Gib zuerst die Endpunkt-URL ein.",
  "settingsModel.endpointHint":
    "Optional. Nutze dies für LiteLLM oder ein anderes OpenAI-kompatibles Gateway.",
  "settingsModel.endpointUrl": "Endpunkt-URL",
  "settingsModel.keyHint":
    "Erstelle einen unter {{host}}. {{provider}} rechnet ihn direkt ab.",
  "settingsModel.keyPlaceholder": "Füge deinen {{provider}}-Schlüssel ein",
  "settingsModel.labs": "Labs",
  "settingsModel.loadFailed": "Anbieter konnten nicht geladen werden.",
  "settingsModel.lockedTip": "Nur Inhaber und Admins können das ändern.",
  "settingsModel.manage": "Verwalten",
  "settingsModel.maxIterationsDescription":
    "Wie lange eine Antwort arbeiten kann, bevor sie pausiert.",
  "settingsModel.maxIterationsInvalid":
    "Gib eine ganze Zahl von {{min}} bis {{max}} ein.",
  "settingsModel.modelCount_one": "{{count}} Modell",
  "settingsModel.modelCount_other": "{{count}} Modelle",
  "settingsModel.modelOption": "{{model}} · {{provider}}",
  "settingsModel.models": "Modelle",
  "settingsModel.modelsHint":
    "Ausgewählte Modelle erscheinen in der Modellauswahl.",
  "settingsModel.modelsHintService":
    "Chatmodelle sind optional. Lass sie abgewählt, um diesen Schlüssel nur für {{service}} zu nutzen.",
  "settingsModel.modelsIdle":
    "Füge einen Schlüssel ein, um die Modelle zu sehen, die er nutzen kann.",
  "settingsModel.modelsIdleOllama":
    "Gib die Endpunkt-URL ein, um die installierten Modelle zu sehen.",
  "settingsModel.modelsSaveFailed":
    "Der Schlüssel wurde gespeichert, die Modellliste aber nicht. {{message}}",
  "settingsModel.noChatModels": "Keine Chatmodelle",
  "settingsModel.noModelsFound": "Keine Modelle gefunden.",
  "settingsModel.notSet": "Nicht festgelegt",
  "settingsModel.nothingElse": "Nichts anderes nutzt diesen Schlüssel.",
  "settingsModel.ollamaHint": "Kein API-Schlüssel erforderlich.",
  "settingsModel.orgProviders": "Anbieter der Organisation",
  "settingsModel.orgSettings": "Einstellungen der Organisation",
  "settingsModel.organization": "Organisation",
  "settingsModel.pasteFirst": "Füge zuerst einen Schlüssel ein.",
  "settingsModel.personal": "Persönlich",
  "settingsModel.personalProviders": "Persönliche Anbieter",
  "settingsModel.previewFailed":
    "Die Auswirkungen konnten nicht geprüft werden.",
  "settingsModel.provider": "Anbieter",
  "settingsModel.providerErrorHeadline":
    "{{provider}} konnte diesen Schlüssel nicht prüfen",
  "settingsModel.reasonEndpoint": "Prüfe die Endpunkt-URL.",
  "settingsModel.reasonOllamaUnreachable": "Prüfe die URL und ob Ollama läuft.",
  "settingsModel.reasonPrefix":
    "{{provider}}-Schlüssel beginnen mit {{prefix}}.",
  "settingsModel.reasonRejected":
    "Prüfe, ob du ihn vollständig kopiert hast, oder erstelle einen neuen.",
  "settingsModel.reasonTryAgain": "Versuche es gleich noch einmal.",
  "settingsModel.reasonWrongProvider":
    "Das sieht nach einem {{provider}}-Schlüssel aus.",
  "settingsModel.reasonWrongProviderVowel":
    "Das sieht nach einem {{provider}}-Schlüssel aus.",
  "settingsModel.reconnect": "Erneut verbinden",
  "settingsModel.rejected":
    "{{provider}} hat diesen Schlüssel am {{date}} abgelehnt. Chats, die ihn nutzen, stoppen, bis du ihn ersetzt.",
  "settingsModel.rejectedAskAdmin":
    "{{provider}} hat diesen Schlüssel am {{date}} abgelehnt. Bitte einen Inhaber oder Admin, ihn zu ersetzen.",
  "settingsModel.rejectedHeadline":
    "{{provider}} hat diesen Schlüssel abgelehnt",
  "settingsModel.unreadable":
    "Die gespeicherte Anbietereinstellung ist nicht lesbar. Ersetze sie, um den Zugriff wiederherzustellen.",
  "settingsModel.unreadableAskAdmin":
    "Die gespeicherte Anbietereinstellung ist nicht lesbar. Bitte einen Inhaber oder Admin, sie zu ersetzen.",
  "settingsModel.remove": "Entfernen",
  "settingsModel.removeProvider": "Anbieter entfernen",
  "settingsModel.removeTitle": "{{provider}} entfernen?",
  "settingsModel.removing": "Wird entfernt",
  "settingsModel.replace": "Ersetzen",
  "settingsModel.replaceEndpoint": "Endpunkt ersetzen",
  "settingsModel.replaceKey": "Schlüssel ersetzen",
  "settingsModel.restrictBody":
    "Mitglieder können nur Anbieter der Organisation nutzen.",
  "settingsModel.restrictConfirm": "Schlüssel einschränken",
  "settingsModel.restrictDescription":
    "Mitglieder können nur Anbieter der Organisation nutzen, und Schlüssel, die sie hinzugefügt haben, funktionieren nicht mehr.",
  "settingsModel.restrictLabel": "Persönliche API-Schlüssel einschränken",
  "settingsModel.restrictMemberBuilder":
    "Ihre persönliche Builder.io-Verbindung funktioniert nicht mehr.",
  "settingsModel.restrictMemberChats":
    "Ihre Chats wechseln zu Anbietern der Organisation.",
  "settingsModel.restrictMemberKeys_one":
    "Ihr {{providers}}-Schlüssel funktioniert nicht mehr.",
  "settingsModel.restrictMemberKeys_other":
    "Ihre {{providers}}-Schlüssel funktionieren nicht mehr.",
  "settingsModel.restrictNewKeysBody":
    "Mitglieder können keine hinzufügen. Inhaber und Admins weiterhin schon.",
  "settingsModel.restrictNewKeysTitle": "Neue persönliche Schlüssel",
  "settingsModel.restrictTitle": "Persönliche API-Schlüssel einschränken?",
  "settingsModel.restricted":
    "Inhaber und Admins haben persönliche API-Schlüssel eingeschränkt.",
  "settingsModel.restrictedRow":
    "Wird nicht verwendet, solange persönliche API-Schlüssel eingeschränkt sind.",
  "settingsModel.restricting": "Wird eingeschränkt",
  "settingsModel.retry": "Erneut versuchen",
  "settingsModel.save": "Speichern",
  "settingsModel.savedRejected":
    "{{provider}} hat den gespeicherten Schlüssel abgelehnt. Füge einen neuen ein.",
  "settingsModel.saving": "Wird gespeichert",
  "settingsModel.selectAll": "Alle auswählen",
  "settingsModel.settingLoadFailed":
    "Diese Einstellung konnte nicht geladen werden.",
  "settingsModel.unreachableHeadline": "{{provider}} ist nicht erreichbar",
  "settingsModel.view": "Ansehen",
  "settingsModel.whatHappens": "Was passiert",
  "settingsModel.who": "Wer es nutzen kann",
  "settingsModel.whoHintAdmin":
    "Persönliche Anbieter gehören nur dir. Anbieter der Organisation funktionieren für alle in {{org}}.",
  "settingsModel.whoHintMember":
    "Nur Inhaber und Admins können Anbieter der Organisation hinzufügen.",
  "settingsModel.whoHintService": "Dienste nutzen Schlüssel der Organisation.",
  "settingsSubAgents.connect": "Agent verbinden",
  "settingsSubAgents.orgApps": "{{org}}-Apps",
  "settingsSubAgents.workspaceApps": "Workspace-Apps",
  "settingsSubAgents.external": "Externe Agenten",
  "settingsSubAgents.custom": "Eigene Agenten",
  "settingsSubAgents.managedByAdmins": "Von Admins verwaltet",
  "settingsSubAgents.appsEmpty": "Noch keine Apps verbunden",
  "settingsSubAgents.externalEmpty":
    "Verbinde Foundry, Gemini Enterprise, Anthropic oder einen beliebigen A2A-Agenten.",
  "settingsSubAgents.externalEmptyTitle": "Noch keine externen Agenten",
  "settingsSubAgents.customEmpty":
    "Lege einen fokussierten Agenten an, an den der Hauptagent Aufgaben delegieren kann.",
  "settingsSubAgents.customEmptyTitle": "Noch keine eigenen Agenten",
  "settingsSubAgents.addAgent": "Agent hinzufügen",
  "settingsSubAgents.describe": "Dem Agenten beschreiben",
  "settingsSubAgents.describePlaceholder":
    "Ein Design-Agent, der Layouts bewertet und UI-Richtungen vorschlägt",
  "settingsSubAgents.write": "Selbst schreiben",
  "settingsSubAgents.name": "Name",
  "settingsSubAgents.description": "Beschreibung",
  "settingsSubAgents.instructions": "Anweisungen",
  "settingsSubAgents.loadFailed":
    "Verbundene Agenten konnten nicht geladen werden.",
  "settingsSubAgents.statusUnreachable": "Nicht erreichbar",
  "settingsSubAgents.edit": "Bearbeiten",
  "settingsSubAgents.editTitle": "{{name}} bearbeiten",
  "settingsSubAgents.removeDescription":
    "Der Agent delegiert für alle in {{org}} nicht mehr an {{name}}.",
  "settingsSubAgents.removeDescriptionSolo":
    "Der Agent delegiert nicht mehr an {{name}}.",
  "settingsSubAgents.directoryTitle": "Agenten verbinden",
  "settingsSubAgents.anyAgent": "Beliebiger A2A-Agent",
  "settingsSubAgents.anyAgentHint": "Füge die URL einer Agent Card ein.",
  "settingsSubAgents.registryLink": "Global A2A Registry durchsuchen",
  "settingsSubAgents.connectTitle": "{{name}} verbinden",
  "settingsSubAgents.close": "Schließen",
  "observability.insights.rawTrace":
    "Rohdaten-Trace (alle Spans mit Ein- und Ausgaben)",
  "reportProblem.menuItem": "Problem melden",
  "reportProblem.title_one":
    "Anhängen, was die App in der letzten {{count}} Sekunde getan hat?",
  "reportProblem.title_other":
    "Anhängen, was die App in den letzten {{count}} Sekunden getan hat?",
  "reportProblem.noEvents": "Noch nichts aufgezeichnet.",
  "reportProblem.send": "An Agent senden",
  "reportProblem.copy": "Problembericht kopieren",
  "reportProblem.attaching": "Wird angehängt…",
  "reportProblem.notAttached": "Der Bericht wurde nicht angehängt.",
  "reportProblem.agentMessage":
    "In der App ist etwas schiefgelaufen. Erkläre anhand des angehängten Problemberichts, was passiert ist.",
  "unsupportedDevice.title": "Auf einem größeren Bildschirm öffnen",
  "unsupportedDevice.titleDeck":
    "Dieses Deck auf einem größeren Bildschirm öffnen",
  "unsupportedDevice.titleDesign":
    "Dieses Design auf einem größeren Bildschirm öffnen",
  "unsupportedDevice.body":
    "{{app}} funktioniert auf iPad, Tablets und Desktops. Schick dir den Link, um dort weiterzumachen.",
  "unsupportedDevice.email": "Link per E-Mail senden",
  "unsupportedDevice.share": "Link teilen",
  "unsupportedDevice.copy": "Link kopieren",
  "unsupportedDevice.copyFailed": "Link konnte nicht kopiert werden",
  "unsupportedDevice.copied": "Link kopiert",
  "unsupportedDevice.emailSubject": "{{app}} auf deinem Computer öffnen",
  "composer.stop": "Stoppen",
  "message.copyCode": "Code kopieren",
  "message.codeCopied": "Kopiert",
  "message.codeBlock": "Codeblock",
  "message.codeBlockLanguage": "{{language}}-Code",
  "message.table": "Tabelle",
  "message.runStopped": "Gestoppt",
  "message.responseReady": "Antwort bereit",
  "message.responseFailed": "Antwort fehlgeschlagen",
  "message.waitingForApproval": "Wartet auf Freigabe",
  "message.waitingForInput": "Wartet auf Eingabe",
  "message.workSummaryFailedCount":
    "{{summary}}, fehlgeschlagene Versuche: {{count}}",
  "message.taskStatusPending": "Ausstehend",
  "message.taskStatusRunning": "Läuft",
  "message.taskStatusCompleted": "Erledigt",
  "message.taskStatusFailed": "Fehlgeschlagen",
  "message.taskStatusAwaitingInput": "Eingabe nötig",
  "message.untitledTask": "Unbenannte Aufgabe",
  "message.connectProvider": "{{provider}} verbinden",
  "message.connectionDeclined": "{{provider}} nicht verbunden",
  "message.connectionAdminRequiredTitle": "{{provider}} benötigt einen Admin",
  "message.branchPositionLabel": "Antwort {{index}} von {{count}}",
  "message.taskListChecked": "Erledigt",
  "message.taskListUnchecked": "Nicht erledigt",
  "message.threadLoadFailed": "Dieser Chat konnte nicht geladen werden.",
  "common.reconnect": "Erneut verbinden",
  "message.closeTabFailed":
    "Dieser Tab konnte nicht geschlossen werden. Versuche es erneut.",
  "message.restoreInProgress":
    "Eine Wiederherstellung des Chatverlaufs läuft bereits.",
  "message.restoreUnavailable": "Ein Chat-Lauf ist bereits aktiv.",
  "message.restoreSubmissionInProgress":
    "Eine Chat-Nachricht wird bereits gesendet.",
  "composer.agentSection": "Agent",
  "composer.modelSection": "Modell",
  "composer.effortSection": "Aufwand",
  "composer.modelButtonWithAgent": "{{model}}. Agent: {{agent}}",
  "guided.title": "Bevor ich generiere",
  "guided.description":
    "Nutze „Andere“ für eigene Angaben oder lass den Agenten entscheiden.",
  "guided.skip": "Überspringen",
  "guided.continue": "Weiter",
  "guided.exploreLabel": "Ein paar Optionen erkunden",
  "guided.exploreDescription":
    "Zeig mir zuerst ein paar unterschiedliche Richtungen, bevor du dich festlegst.",
  "guided.decideLabel": "Den Agenten entscheiden lassen",
  "guided.decideDescription":
    "Entscheide nach eigenem Ermessen und mach weiter.",
  "guided.other": "Andere…",
  "guided.otherDescription": "Sag dem Agenten genau, was du meinst.",
  "guided.recommended": "Empfohlen",
  "guided.question": "Frage",
  "guided.questionProgress": "{{current}}/{{total}}",
  "guided.questionProgressLabel": "{{current}} von {{total}}",
  "guided.ownResponse": "Oder eigene Antwort schreiben",
  "guided.next": "Weiter",
  "guided.send": "Senden",
  "guided.dismiss": "Fragen schließen",
  "guided.chooseFiles": "Dateien auswählen…",
  "guided.typeAnswer": "Antwort eingeben…",
  "guided.typeCustomAnswer": "Eigene Antwort eingeben…",
  "guided.dropFiles": "Dateien hierher ziehen oder",
  "guided.browseFiles": "durchsuchen",
  "guided.removeFile": "{{name}} entfernen",
  "guided.submitMessage": "Hier sind meine Antworten. Leg los.",
  "guided.skipMessage":
    "Überspringe die Fragen und lass den Agenten entscheiden.",
  "agentPanel.terminalTab": "Terminal {{index}}",
  "agentPanel.mainThread": "Hauptchat",
  "agentPanel.chatTabs": "Chats",
  "agentPanel.clisLoadFailed": "CLIs konnten nicht geladen werden.",
  "agentPanel.terminalTabs": "Terminals",
  "agentPanel.subAgentTabs": "Sub-Agenten",
  "agentPanel.resizePanel": "Größe des Agent-Bereichs ändern",
  "keepTabOpen.title": "Lass diesen Tab geöffnet.",
  "keepTabOpen.body":
    "Diese Aufgabe läuft über deinen Browser weiter. Wenn du diesen Tab schließt oder verlässt, wird sie pausiert, bis du zurückkommst.",
  "conversation.empty": "Noch keine Nachrichten",
  "conversation.loading": "Sitzung wird geladen",
  "conversation.open": "Öffnen",
  "conversation.toolInput": "Eingabe",
  "conversation.toolResult": "Ergebnis",
  "mcpApps.loading": "App wird geladen",
  "mcpApps.resourceUnavailable":
    "Die Ressource der MCP-App war nicht verfügbar.",
  "mcpApps.openInNewTab": "In neuem Tab öffnen",
  "mcpApps.initFailed": "Die MCP-App konnte nicht initialisiert werden.",
  "mcpApps.readOnly": "Diese gespeicherte MCP-App ist schreibgeschützt.",
  "markdown.opensInNewTab": "(öffnet sich in einem neuen Tab)",
  "iframeEmbed.blocked": "Einbettung blockiert",
  "iframeEmbed.missingSrc": "Quelle fehlt",
  "iframeEmbed.crossOrigin": "Ursprungsübergreifende URL nicht erlaubt",
  "iframeEmbed.embeddedContent": "Eingebetteter Inhalt",
  "codeAgent.working": "Der Code-Agent arbeitet an deiner Anfrage…",
  "codeAgent.applied": "Codeänderungen übernommen",
  "toolCells.showEarlierLines": "{{count}} frühere Zeilen anzeigen",
  "toolCells.showMoreLines": "{{count}} weitere Zeilen anzeigen",
  "toolCells.partial": "Teilweise",
  "toolCells.callPeer": "{{agent}} aufrufen",
  "toolCells.notRun": "Nicht ausgeführt",
  "toolCells.timedOut": "Zeitüberschreitung",
  "toolCells.exitCode": "Exit-Code {{code}}",
  "toolCells.copyOutput": "Ausgabe kopieren",
  "toolCells.lineAdded": "Hinzugefügt",
  "toolCells.lineRemoved": "Entfernt",
  "codeRequired.requestFailed": "Anfrage fehlgeschlagen ({{status}})",
  "chatFirst.chats": "Chats",
  "chatFirst.noChats": "Noch keine Chats.",
  "chatFirst.newTab": "Neuer Tab",
  "chatFirst.agentNavigation": "Agent-Navigation",
  "chatFirst.primaryNavigation": "Hauptnavigation",
  "chatFirst.newChat": "Neuer Chat",
  "chatFirst.search": "Suchen",
  "chatFirst.workspaceApps": "Apps",
  "chatFirst.allApps": "Alle Apps",
  "chatFirst.integrations": "Integrationen",
  "chatFirst.scheduled": "Geplant",
  "chatFirst.createWorkspaceApp": "App erstellen",
  "chatFirst.openApp": "{{name}} öffnen",
  "chatFirst.appLabel": "App {{name}}",
  "chatFirst.appsLoadError": "Apps konnten nicht geladen werden",
  "chatFirst.noWorkspaceApps": "Noch keine Apps",
  "chatFirst.createApp": "App erstellen",
  "chatFirst.retry": "Erneut versuchen",
  "chatFirst.dismiss": "Schließen",
  "chatFirst.unpinApp": "Diese App lösen",
  "chatFirst.pinApp": "Diese App anheften",
  "chatFirst.reloadApp": "App neu laden",
  "chatFirst.removePinned": "Aus angehefteten Apps entfernen",
  "chatFirst.pinTop": "App oben anheften",
  "chatFirst.moveUp": "Nach oben",
  "chatFirst.moveDown": "Nach unten",
  "chatFirst.removeApp": "App aus dem Workspace entfernen",
  "chatFirst.showMore": "Mehr anzeigen",
  "chatFirst.showLess": "Weniger anzeigen",
  "chatFirst.showMoreCount": "{{count}} weitere anzeigen",
  "chatFirst.appOrderUnavailable":
    "Die App-Reihenfolge konnte auf diesem Gerät nicht gespeichert werden.",
  "chatFirst.openSideSurfaces": "Seitenbereiche öffnen",
  "chatFirst.sideSurfaces": "Seitenbereiche",
  "chatFirst.resizeSideSurface": "Größe des Seitenbereichs ändern",
  "chatFirst.closeTab": "{{name}} schließen",
  "chatFirst.close": "Schließen",
  "chatFirst.closeOthers": "Andere schließen",
  "chatFirst.closeToRight": "Rechts davon schließen",
  "chatFirst.closeAll": "Alle schließen",
  "chatFirst.deferred": "Zurückgestellt",
  "chatFirst.openActivity": "Aktivität öffnen",
  "chatFirst.unavailable": "Dieser Bereich ist hier nicht verfügbar.",
  "chatFirst.browserBack": "Zurück",
  "chatFirst.browserForward": "Vorwärts",
  "chatFirst.browserReload": "Seite neu laden",
  "chatFirst.browserAddress": "Browseradresse",
  "chatFirst.browserOpenExternal": "In externem Browser öffnen",
  "chatFirst.browserClose": "Browser schließen",
  "chatFirst.browserPage": "Browserseite",
  "chatFirst.browserInvalidUrl":
    "Gib eine vollständige http(s)-URL ein, um sie aufzurufen.",
  "chatFirst.browserPreviewStarting": "Vorschau wird gestartet…",
  "chatFirst.browserPreviewError": "Vorschau nicht verfügbar",
  "chatFirst.appUnavailable": "Diese Workspace-App ist nicht mehr verfügbar.",
  "chatFirst.appLoadError": "Diese App konnte nicht geladen werden",
  "chatFirst.appLoading": "App wird geladen",
  "chatFirst.agentActivityEyebrow": "Workspace",
  "chatFirst.agentActivityTitle": "Agent-Aktivität",
  "chatFirst.agentActivityDescription":
    "Verfolge Läufe und öffne eine zweite Sitzung neben diesem Chat.",
  "chatFirst.refreshAgentActivity": "Agent-Aktivität aktualisieren",
  "chatFirst.noAgentSessions": "Noch keine Agent-Sitzungen",
  "chatFirst.startAgentSession":
    "Starte einen Agent-Lauf, dann erscheint er hier.",
  "chatFirst.watchSession": "Ansehen",
  "chatFirst.copySessionId": "Sitzungs-ID kopieren",
  "chatFirst.copySessionIdFor": "Sitzungs-ID für {{name}} kopieren",
  "chatFirst.sessionIdCopied": "Sitzungs-ID kopiert",
  "chatFirst.sessionIdShort": "ID",
  "chatFirst.copied": "Kopiert",
  "chatFirst.agentActivityStatusQueued": "In Warteschlange",
  "chatFirst.agentActivityStatusRunning": "Läuft",
  "chatFirst.agentActivityStatusPaused": "Pausiert",
  "chatFirst.agentActivityStatusNeedsApproval": "Freigabe nötig",
  "chatFirst.agentActivityStatusCompleted": "Abgeschlossen",
  "chatFirst.agentActivityStatusErrored": "Benötigt Aufmerksamkeit",
  "chatFirst.agentActivityStatusRecent": "Kürzlich",
  "chatFirst.agentActivityStatusUnknown": "Unbekannt",
  "chatFirst.watchingSession": "{{name}} wird angesehen",
  "chatFirst.session": "Sitzung",
  "chatFirst.stopWatchingSession": "Sitzung nicht mehr ansehen",
  "chatFirst.stopWatching": "Nicht mehr ansehen",
  "chatFirst.watchedSession": "Angesehene Sitzung",
  "chatFirst.agentsTitle": "Unteragenten",
  "guided.submitProgress": "{{label}} ({{answered}} von {{total}})",
  "approval.answerPending": "Antwort erforderlich",
  "feedback.label": "Feedback",
  "feedback.goodResponse": "Gute Antwort",
  "feedback.badResponse": "Schlechte Antwort",
  "feedback.note": "Notiz hinzufügen (optional)",
  "message.moreActions": "Weitere Aktionen",
  "message.fewerActions": "Weniger Aktionen",
  "activity.showMore": "{{count}} weitere anzeigen",
  "message.editing": "Nachricht wird bearbeitet",
  "message.editingHint":
    "Beim Senden wird der Chat ab dieser Nachricht abgezweigt.",
  "history.refreshFailed": "Chats konnten nicht aktualisiert werden",
  "message.forkFromHere": "Ab hier abzweigen",
  "feedback.rate": "Antwort bewerten",
  "composer.suggestedActions": "Vorgeschlagene Aktionen",
  "message.runDetails": "Ausführungsdetails",
  "message.creditsUsed": "Verbrauchte Credits",
  "message.cost": "Kosten",
  "message.toolCalls": "Toolaufrufe",
  "message.modelUsed": "Verwendetes Modell",
  "message.detailUnavailable": "Nicht verfügbar",
  "message.notRecorded": "Nicht erfasst",
  "message.incomplete": "Unvollständig",
  "message.estimatedAmount": "{{amount}} geschätzt",
  "message.mixedAmount": "{{amount}} gemeldet und geschätzt",
  "composer.newChatPlaceholder": "Frag mich etwas",
  "composer.replyPlaceholder": "Antworten…",
  "mentions.noCommands": "Keine Befehle",
  "mentions.noMatches": "Keine Treffer",
  "queue.dragToReorder": "Zum Neuordnen ziehen",
  "queue.attachedImage": "Angehängtes Bild",
  "queue.moveUp": "Nach oben",
  "queue.moveDown": "Nach unten",
  "queue.movedToPosition": "An Position {{position}} von {{count}} verschoben",
  "queue.reorderFailed":
    "Die Warteschlange konnte nicht neu geordnet werden. Versuche es erneut.",
  "composer.effort": "Aufwand",
  "composer.moreModels": "Weitere Modelle",
  "composer.modelCost": "Kosten",
  "composer.modelReasoning": "Schlussfolgern",
  "composer.modelSpeed": "Geschwindigkeit",
  "composer.modelRatingAria": "{{label}} {{value}} von 5",
  "composer.contextWindow": "Kontextfenster",
  "composer.tokenCount": "{{count}} Token",
  "composer.billingBuilderCredits": "Verwendet Builder-Guthaben",
  "composer.billingProviderKey":
    "Wird über deinen {{provider}}-Schlüssel abgerechnet",
  "composer.billingSubscription": "Verwendet deinen {{plan}}-Tarif",
  "composer.modelDescription.auto": "Verwendet das Standardmodell",
  "composer.modelDescription.claude-opus-5-5":
    "Leistungsstärkstes Claude-Modell für komplexe Aufgaben",
  "composer.modelDescription.gpt-6-2-sol":
    "Leistungsstärkstes GPT-Modell für komplexes Schlussfolgern",
  "composer.modelDescription.gemini-4-carbon":
    "Leistungsstärkstes Gemini-Modell für komplexe Aufgaben",
  "composer.modelDescription.claude-sonnet-5-5":
    "Ausgewogene Geschwindigkeit und Leistung für den Alltag",
  "composer.modelDescription.gpt-5-6-terra":
    "GPT-Modell der Mittelklasse mit ausgewogenen Kosten und Leistung",
  "composer.modelDescription.claude-haiku-5-5":
    "Schnellstes Claude-Modell für kurze Aufgaben",
  "composer.modelDescription.gpt-6-luna":
    "Schnelles, günstigeres GPT-Modell für alltägliche Aufgaben",
  "composer.modelDescription.gemini-4-hydrogen":
    "Schnelles Gemini-Modell für alltägliche Aufgaben",
  "composer.modelDescription.gpt-5-4-mini": "Kleines, günstiges GPT-Modell",
  "composer.modelDescription.gpt-5-1-codex-mini":
    "Kleines, auf Code abgestimmtes GPT-Modell",
  "composer.modelDescription.gemini-3-5-flash-lite":
    "Günstigstes Gemini-Modell für einfache Aufgaben in großer Zahl",
  "composer.modelDescription.grok-code-fast": "Schnelles Code-Modell von xAI",
  "composer.modelDescription.qwen3-coder": "Open-Weight-Code-Modell von Qwen",
  "contextRing.usedLabel": "Kontext zu {{percent}} % genutzt",
  "contextRing.untilAutoCompact":
    "Noch {{tokens}} bis zur automatischen Verdichtung",
  "contextRing.compactNow": "Jetzt verdichten",
  "contextRing.system": "System",
  "contextRing.nothingToCompact":
    "In diesem Thread ist bereits alles verdichtet.",
  "contextRing.compacted": "Verdichtet. Gilt ab der nächsten Nachricht.",
  "contextRing.compactFailed": "Dieser Thread konnte nicht verdichtet werden.",
  "workSteps.showMoreOne": "1 weiteren Schritt anzeigen",
  "workSteps.showMoreOther": "{{count}} weitere Schritte anzeigen",
  "workSteps.moreGroups": "+{{count}} weitere",
  "workSteps.moreObjects": "+{{count}}",
  "workSteps.searchedOne": "1 Suchanfrage durchsucht",
  "workSteps.searchedOther": "{{count}} Suchanfragen durchsucht",
  "workSteps.readPagesOne": "1 Seite gelesen",
  "workSteps.readPagesOther": "{{count}} Seiten gelesen",
  "workSteps.fetchedOne": "1 URL abgerufen",
  "workSteps.fetchedOther": "{{count}} URLs abgerufen",
  "workSteps.sourcesOne": "1 Quelle verwendet",
  "workSteps.sourcesOther": "{{count}} Quellen verwendet",
  "workSteps.frameworkFrames": "{{count}} Framework-Frames",
  "workSteps.copyStackTrace": "Stacktrace kopieren",
  "workSteps.readFilesOne": "1 Datei gelesen",
  "workSteps.readFilesOther": "{{count}} Dateien gelesen",
  "workSteps.editedOne": "1 Datei bearbeitet",
  "workSteps.editedOther": "{{count}} Dateien bearbeitet",
  "workSteps.ranCommandsOne": "1 Befehl ausgeführt",
  "workSteps.ranCommandsOther": "{{count}} Befehle ausgeführt",
  "workSteps.ranActionsOne": "1 Aktion ausgeführt",
  "workSteps.ranActionsOther": "{{count}} Aktionen ausgeführt",
  "workSteps.usedTool": "{{tool}} verwendet",
  "workSteps.failedCount": "{{count}} fehlgeschlagen",
  "workSteps.searching": "Suche",
  "workSteps.readingPages": "Seiten lesen",
  "workSteps.fetching": "URLs abrufen",
  "workSteps.readingFiles": "Dateien lesen",
  "workSteps.editing": "Dateien bearbeiten",
  "workSteps.runningCommands": "Befehle ausführen",
  "workSteps.runningActions": "Aktionen ausführen",
  "workSteps.sourcesUsed": "Verwendet: {{sources}}",
  "workSteps.sourcesSeparator": ", ",
  "workSteps.sourcesDocumentsOne": "1 Seite",
  "workSteps.sourcesDocumentsOther": "{{count}} Seiten",
  "workSteps.sourcesWebOne": "1 Webseite",
  "workSteps.sourcesWebOther": "{{count}} Webseiten",
  "workSteps.sourcesFilesOne": "1 Datei",
  "workSteps.sourcesFilesOther": "{{count}} Dateien",
  "workSteps.sourcesSearchesOne": "1 Suche",
  "workSteps.sourcesSearchesOther": "{{count}} Suchen",
  "workSteps.sourceRead": "Gelesen",
  "workSteps.sourceOpened": "Geöffnet",
  "workSteps.sourceSearched": "Gesucht",
  "workSteps.sourceFailedRead": "{{name}} konnte nicht gelesen werden",
  "workSteps.sourceFailedOpen": "{{name}} konnte nicht geöffnet werden",
  "workSteps.sourceFailedSearch": "Suche nach {{name}} fehlgeschlagen",
  "workSteps.sourceFailedPage": "Eine Seite konnte nicht gelesen werden",
  "workSteps.sourceFailedFile": "Eine Datei konnte nicht gelesen werden",
  "workSteps.sourceFailedWeb": "Eine Webseite konnte nicht geöffnet werden",
  "workSteps.sourceFailedSearchAny": "Suche fehlgeschlagen",
  "composer.effortDefaultBadge": "Empfohlen",
  "queue.itemBusy": "Diese Nachricht wird nach dieser Antwort gesendet.",
  "queue.itemBlocked":
    "Diese Nachricht konnte nicht gesendet werden. Entferne sie und sende sie erneut.",
  "queue.orderStale":
    "Die Warteschlange hat sich geändert. Versuche es erneut.",
  "tabs.moreTabs": "{{count}} weitere",
  "tabs.openChats": "Geöffnete Chats",
  "queue.stopAndSend": "Stoppen und senden",
  "queue.stopAndSendHint":
    "Stoppt die aktuelle Antwort und sendet dann diese Nachricht",
  "queue.sending": "Wird gesendet…",
  "queue.sendsAfterReply": "Wird nach dieser Antwort gesendet",
  "commands.planNext": "Nächste Nachricht planen",
  "composer.removePlan": "Plan entfernen",
  "contextRing.title": "Kontextfenster",
  "contextRing.usage": "{{used}} / {{window}} ({{percent}} %)",
  "contextRing.breakdown": "Aufschlüsselung",
  "contextRing.freeSpace": "Freier Platz",
  "history.unread": "Ungelesen",
  "documentTitle.running": "Arbeitet · {{title}}",
  "documentTitle.replyReady": "Antwort bereit · {{title}}",
  "voice.dictation.recording": "Diktat läuft",
  "voice.dictation.errors.permissionsPolicy":
    "Diese App blockiert den Mikrofonzugriff über ihre Browser-Berechtigungsrichtlinie. Lade die App neu oder öffne sie direkt in einem Browser-Tab.",
  "voice.dictation.errors.microphoneBlocked":
    "Der Mikrofonzugriff ist blockiert. Klicke in der Adressleiste auf das Symbol für die Website-Einstellungen, erlaube das Mikrofon für diese App und versuche es erneut.",
  "voice.dictation.errors.microphoneBlockedBySystem":
    "Dein Computer blockiert den Mikrofonzugriff für diesen Browser. Erlaube ihn in den Datenschutzeinstellungen des Systems und versuche es erneut.",
  "voice.dictation.errors.noMicrophone":
    "Kein Mikrofon gefunden. Schließe eines an oder wähle einen anderen Eingang und versuche es erneut.",
  "voice.dictation.errors.microphoneBusy":
    "Dein Mikrofon wird von einer anderen App verwendet. Schließe die andere App oder wähle einen anderen Eingang und versuche es erneut.",
  "voice.dictation.errors.startFailed":
    "Diktat konnte nicht gestartet werden. Versuche es erneut.",
  "voice.dictation.errors.speechServiceUnreachable":
    "Die Spracherkennung konnte ihren Dienst nicht erreichen. Prüfe deine Verbindung oder wähle unter Sprachtranskription in den Einstellungen eine andere Quelle.",
  "voice.dictation.errors.noAudioCaptured":
    "Das Diktat wurde beendet, bevor Audio aufgenommen wurde. Eine andere App oder ein anderer Tab verwendet möglicherweise das Mikrofon. Schließe sie oder wähle unter Sprachtranskription in den Einstellungen eine andere Quelle.",
  "voice.dictation.errors.speechRecognitionFailed":
    "Spracherkennung fehlgeschlagen: {{error}}",
  "voice.dictation.errors.recordingUnsupported":
    "Dein Browser unterstützt keine Audioaufnahme. Wähle unter Sprachtranskription in den Einstellungen die Browser-Option.",
  "voice.dictation.errors.transcriptionFailedStatus":
    "Transkription fehlgeschlagen ({{status}}). Versuche es erneut.",
  "voice.dictation.errors.transcriptionFailed":
    "Transkription fehlgeschlagen. Prüfe deinen Anbieter unter Sprachtranskription in den Einstellungen.",
  "voice.dictation.errors.speechRecognitionUnsupported":
    "Dein Browser unterstützt keine Spracherkennung. Füge in den Einstellungen einen OpenAI-API-Schlüssel hinzu, um die Whisper-Transkription zu nutzen.",
  "voice.dictation.errors.googleRealtimeStartFailed":
    "Google-Echtzeittranskription konnte nicht gestartet werden ({{status}}).",
  "voice.dictation.errors.googleRealtimeUploadFailed":
    "Echtzeit-Audio-Upload fehlgeschlagen.",
  "voice.dictation.errors.googleRealtimeFailed":
    "Google-Echtzeittranskription fehlgeschlagen.",
  "voice.dictation.errors.googleRealtimeConnectionFailed":
    "Die Google-Echtzeittranskription hat die Verbindung verloren.",
  "voice.dictation.errors.googleRealtimeStreamFailed":
    "Der Echtzeit-Stream konnte nicht gestartet werden.",
  "voice.dictation.errors.googleRealtimeRecordingUnsupported":
    "Dein Browser unterstützt keine Audioaufnahme, daher kann die Google-Echtzeittranskription nicht starten.",
  "voiceMode.endVoiceChat": "Sprachchat beenden",
  "voiceMode.placeholder": "Hört zu…",
  "voiceMode.muteMicrophone": "Mikrofon stummschalten",
  "voiceMode.unmuteMicrophone": "Mikrofon einschalten",
  "voiceMode.muteSpeaker": "Lautsprecher stummschalten",
  "voiceMode.unmuteSpeaker": "Lautsprecher einschalten",
  "settingsShell.account.voiceChat": "Sprachchat",
  "settingsShell.account.voiceChatLoadError":
    "Deine Sprachchat-Einstellungen konnten nicht geladen werden.",
  "settingsShell.account.voiceChatSaveError":
    "Deine Sprachchat-Einstellungen konnten nicht gespeichert werden.",
  "voice.dictation.cancelTranscription": "Transkription abbrechen",
  "common.noData": "Keine Daten",
  "common.rowsPerPage": "Zeilen pro Seite:",
  "dashboardMode.columnResizePersonal":
    "Ziehen, um die Breite nur für Sie zu ändern. Doppelklick zum Zurücksetzen.",
  "dashboardMode.columnResizeShared":
    "Ziehen, um die Breite für alle zu ändern",
  "sessions.watchReplay": "Wiedergabe ansehen",
  "sqlDashboard.calloutSeverityCritical": "Kritisch",
  "sqlDashboard.calloutSeverityInfo": "Hinweis",
  "sqlDashboard.calloutSeverityWarning": "Warnung",
  "sqlDashboard.chartPointLimitFirst":
    "Die ersten {{shown}} von {{total}} Punkten werden angezeigt",
  "sqlDashboard.chartPointLimitLast":
    "Die letzten {{shown}} von {{total}} Punkten werden angezeigt",
  "sqlDashboard.chartPointLimitNewest":
    "Die neuesten {{shown}} von {{total}} Punkten werden angezeigt",
  "sqlDashboard.waterfallTotal": "Gesamt",
  "sqlDashboard.subtotalLabel": "Gesamt",
  "sqlDashboard.waterfallSubtotal": "Zwischensumme",
  "sqlDashboard.waterfallIncrease": "Anstieg",
  "sqlDashboard.waterfallDecrease": "Rückgang",
  "sqlDashboard.rowsNotDrawnNonNumericPoint":
    "Nicht gezeichnete Zeilen (x oder y nicht numerisch): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonPositiveValue":
    "Nicht gezeichnete Zeilen (Wert fehlt, ist null oder negativ): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnSelfLink":
    "Nicht gezeichnete Zeilen (Verbindung zum selben Knoten): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnCycleLink":
    "Nicht gezeichnete Zeilen (würden eine Schleife bilden): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnNonNumericValue":
    "Nicht gezeichnete Zeilen (Wert nicht numerisch): {{formattedCount}}",
  "sqlDashboard.rowsNotDrawnMissingEndpoint":
    "Nicht gezeichnete Zeilen (keine Quell- und Zielspalten): {{formattedCount}}",
  "sqlDashboard.collapseDescription": "Beschreibung einklappen",
  "sqlDashboard.columnConditionalFormat": "Nach Wert einfärben",
  "sqlDashboard.columnConditionalFormatOff": "Aus",
  "sqlDashboard.columnConditionalFormatHigherBetter": "Höher ist besser",
  "sqlDashboard.columnConditionalFormatLowerBetter": "Niedriger ist besser",
  "sqlDashboard.columnConditionalFormatRules": "Eigene Regeln",
  "sqlDashboard.columnFormat": "Format",
  "sqlDashboard.columnFormatCurrency": "Währung",
  "sqlDashboard.columnFormatDate": "Datum",
  "sqlDashboard.columnFormatDuration": "Dauer (Sekunden)",
  "sqlDashboard.columnFormatNumber": "Zahl",
  "sqlDashboard.columnFormatPercent": "Prozent",
  "sqlDashboard.columnFormatText": "Nur Text",
  "sqlDashboard.columnHide": "Spalte ausblenden",
  "sqlDashboard.columnName": "Spaltenname",
  "sqlDashboard.columnRename": "Spalte umbenennen",
  "sqlDashboard.columnResize": "Spaltenbreite ändern",
  "sqlDashboard.columnShow": 'Einblenden: "{{name}}"',
  "sqlDashboard.columnShowHidden": "Ausgeblendete Spalten einblenden",
  "sqlDashboard.drilldownChartPoints": "Diagrammpunkte",
  "sqlDashboard.metricShowRows": "Daten zu dieser Zahl anzeigen",
  "sqlDashboard.drilldownNextPage": "Nächste Seite der Diagrammpunkte",
  "sqlDashboard.drilldownPageRange":
    "{{start}}–{{end}} von {{total}} werden angezeigt",
  "sqlDashboard.drilldownPreviousPage": "Vorherige Seite der Diagrammpunkte",
  "sqlDashboard.expandDescription": "Beschreibung erweitern",
  "sqlDashboard.filterSeries": "Filter",
  "sqlDashboard.funnelCompleted": "Abgeschlossen",
  "sqlDashboard.funnelLeft": "App verlassen",
  "sqlDashboard.funnelLeftHere": "Hier die App verlassen",
  "sqlDashboard.funnelMovedOn": "Ohne beides weiter",
  "sqlDashboard.funnelOptional": "Optional",
  "sqlDashboard.funnelShown": "{{count}} angezeigt",
  "sqlDashboard.funnelShownLabel": "Angezeigt",
  "sqlDashboard.funnelSkipped": "Übersprungen",
  "sqlDashboard.hide": "Hide",
  "sqlDashboard.metricComparisonBetter": "{{comparison}}, besser",
  "sqlDashboard.metricComparisonDown":
    "Minus {{change}} gegenüber {{previous}} ({{period}})",
  "sqlDashboard.metricComparisonFlat":
    "Keine Änderung gegenüber {{previous}} ({{period}})",
  "sqlDashboard.metricComparisonNoChange": "Keine Änderung",
  "sqlDashboard.metricComparisonPoints": "{{value}} Pp.",
  "sqlDashboard.metricComparisonPreviousPeriod": "Vorperiode",
  "sqlDashboard.metricComparisonUp":
    "Plus {{change}} gegenüber {{previous}} ({{period}})",
  "sqlDashboard.metricComparisonVs": "ggü. {{period}}",
  "sqlDashboard.metricComparisonWorse": "{{comparison}}, schlechter",
  "sqlDashboard.multiColumnSortHelp":
    "Zum Sortieren klicken. Mit Umschalt-Klick eine weitere Sortierung hinzufügen.",
  "sqlDashboard.noXValue": "Kein Wert",
  "filters.filter": "Filtern",
  "filters.toolbar": "Filterleiste",
  "filters.clear": "Zurücksetzen",
  "filters.done": "Fertig",
  "filters.back": "Zurück",
  "filters.apply": "Anwenden",
  "filters.copyLink": "Link kopieren",
  "filters.linkCopied": "Link kopiert",
  "filters.copyFailed": "Link konnte nicht kopiert werden",
  "filters.activeRules": "Aktive Regeln: {{number}}",
  "filters.matchSentence":
    "{{items}} anzeigen, die {{mode}} dieser Regeln entsprechen",
  "filters.modeAll": "allen",
  "filters.modeAny": "einer",
  "filters.and": "und",
  "filters.or": "oder",
  "filters.modeAllDescription": "Jede Regel muss zutreffen (UND)",
  "filters.modeAnyDescription": "Eine passende Regel genügt (ODER)",
  "filters.switchMode": "Ändern, wie Regeln kombiniert werden",
  "filters.groupSentence": "Entspricht {{mode}} dieser Regeln:",
  "filters.addRule": "Regel hinzufügen",
  "filters.addGroup": "Gruppe hinzufügen",
  "filters.removeRule": "Regel entfernen",
  "filters.removeGroup": "Gruppe entfernen",
  "filters.removeChip": "{{label}} entfernen",
  "filters.groupChip": "({{rules}})",
  "filters.noRules":
    "Noch keine Regeln. Füge eine hinzu, um die Liste einzugrenzen.",
  "filters.fieldValue": "{{field}}: {{value}}",
  "filters.quoted": "„{{value}}“",
  "filters.chipNot": "nicht {{value}}",
  "filters.chipOperator": "{{operator}} {{value}}",
  "filters.chooseValue": "Wert auswählen",
  "filters.pickField": "Feld auswählen",
  "filters.searchFieldsAndValues": "Felder und Werte suchen…",
  "filters.search": "Suchen…",
  "filters.fields": "Felder",
  "filters.values": "Werte",
  "filters.noFieldMatch": "Keine Treffer für „{{query}}“.",
  "filters.noValueMatch":
    "„{{query}}“ gibt es nicht. Filter verwenden nur Werte, die es schon gibt.",
  "filters.noValueMatchNoun":
    "„{{query}}“ gibt es nicht als {{noun}}. Filter verwenden nur {{nouns}}, die es schon gibt.",
  "filters.noOptions": "Noch nichts zur Auswahl.",
  "filters.nobody": "Niemand",
  "filters.yes": "Ja",
  "filters.no": "Nein",
  "filters.typeValue": "Wert eingeben",
  "filters.enterNumber": "Zahl eingeben",
  "filters.exactDate": "Genaues Datum",
  "filters.relativeRange": "Relativer Zeitraum",
  "filters.startDate": "Startdatum",
  "filters.endDate": "Enddatum",
  "filters.dateBetween": "{{start}} – {{end}}",
  "filters.dateTimeFormat": "JJJJ-MM-TT oder JJJJ-MM-TT HH:MM",
  "filters.op.is": "ist",
  "filters.op.isNot": "ist nicht",
  "filters.op.isAnyOf": "ist eines von",
  "filters.op.isNoneOf": "ist keines von",
  "filters.op.isEmpty": "ist leer",
  "filters.op.isNotEmpty": "ist nicht leer",
  "filters.op.hasAnyOf": "hat eines von",
  "filters.op.hasNoneOf": "hat keines von",
  "filters.op.hasNone": "hat keine",
  "filters.op.hasSome": "hat welche",
  "filters.op.contains": "enthält",
  "filters.op.doesNotContain": "enthält nicht",
  "filters.op.startsWith": "beginnt mit",
  "filters.op.endsWith": "endet mit",
  "filters.op.isOn": "ist am",
  "filters.op.isNotOn": "ist nicht am",
  "filters.op.isBefore": "ist vor",
  "filters.op.isAfter": "ist nach",
  "filters.op.isOnOrBefore": "ist am oder vor",
  "filters.op.isOnOrAfter": "ist am oder nach",
  "filters.op.isWithin": "liegt in",
  "filters.op.isBetween": "liegt zwischen",
  "filters.op.isMoreThan": "ist mehr als",
  "filters.op.isLessThan": "ist weniger als",
  "filters.op.isAtLeast": "ist mindestens",
  "filters.op.isAtMost": "ist höchstens",
  "filters.date.today": "Heute",
  "filters.date.yesterday": "Gestern",
  "filters.date.tomorrow": "Morgen",
  "filters.date.this.day": "Heute",
  "filters.date.this.week": "Diese Woche",
  "filters.date.this.month": "Dieser Monat",
  "filters.date.this.year": "Dieses Jahr",
  "filters.date.past": "Letzte {{duration}}",
  "filters.date.next": "Nächste {{duration}}",
  "filters.date.direction.past": "Letzte",
  "filters.date.direction.next": "Nächste",
  "filters.views.notSaved": "Nicht gespeichert",
  "filters.views.save": "Speichern",
  "filters.views.saveForMe": "Für mich speichern",
  "filters.views.saveForEveryone": "Für alle speichern",
  "filters.views.onlyYou": "Nur du siehst diese Ansicht.",
  "filters.views.everyoneSees": "Alle im Workspace sehen diese Ansicht.",
  "filters.views.update": "Aktualisieren",
  "filters.views.updateNamed": "„{{name}}“ aktualisieren",
  "filters.views.shareWithEveryone": "Mit allen teilen",
  "filters.views.rename": "Umbenennen",
  "filters.views.delete": "Löschen",
  "filters.views.deleteConfirm":
    "„{{name}}“ löschen? Das lässt sich nicht rückgängig machen.",
  "filters.views.cancel": "Abbrechen",
  "filters.views.name": "Bezeichnung",
  "filters.views.nameTaken": "Es gibt schon eine Ansicht namens „{{name}}“.",
  "filters.views.nameRequired": "Gib der Ansicht einen Namen.",
  "filters.views.byAuthor": "von {{name}}",
  "filters.views.yours": "Deine Ansichten",
  "filters.views.team": "Mit allen geteilt",
  "filters.views.menu": "Optionen für {{name}}",
  "filters.menu.title": "Filter",
  "filters.menu.where": "Wo",
  "filters.menu.either": "entweder",
  "filters.menu.both": "beide",
  "filters.menu.allOf": "alle",
  "filters.menu.wholeGroup": "für die ganze Gruppe",
  "filters.menu.everyLine": "für jede Zeile",
  "filters.menu.joinLabel": "„{{word}}“ vor {{line}}. Ändern",
  "filters.menu.theGroup": "die Gruppe",
  "filters.menu.nowWord": "Jetzt „{{word}}“",
  "filters.menu.nowWordWhole": "Jetzt „{{word}}“ {{scope}}",
  "filters.menu.boxEither": "Gruppe: eine Zeile genügt",
  "filters.menu.boxAll": "Gruppe: jede Zeile muss zutreffen",
  "filters.menu.addFilter": "Filter hinzufügen",
  "filters.menu.addGroup": "Gruppe hinzufügen",
  "filters.menu.addToGroup": "Zur Gruppe hinzufügen",
  "filters.menu.already": "{{field}} ist bereits ein Filter",
  "filters.menu.closeLine": "Diesen Filter schließen",
  "filters.menu.removeLine": "Filter entfernen: {{line}}",
  "filters.menu.removed": "{{line}} entfernt",
  "filters.menu.cleared": "Filter gelöscht",
  "filters.menu.moreFor": "Mehr für {{line}}",
  "filters.menu.moreForGroup": "Mehr für diese Gruppe",
  "filters.menu.turnIntoGroup": "In Gruppe umwandeln",
  "filters.menu.groupWith": "{{line}} gruppieren mit",
  "filters.menu.takeOut": "Aus der Gruppe nehmen",
  "filters.menu.takenOut": "Aus der Gruppe genommen",
  "filters.menu.ungroup": "Gruppierung aufheben",
  "filters.menu.ungrouped": "Gruppierung aufgehoben",
  "filters.menu.removeGroup": "Gruppe entfernen",
  "filters.menu.duplicated": "Dupliziert",
  "filters.menu.dragHandle": "{{line}} ziehen",
  "filters.menu.dragStart": "{{line}} aufgenommen",
  "filters.menu.dragOver": "{{line}}: {{place}}",
  "filters.menu.dragBefore": "vor {{line}}",
  "filters.menu.dragEndOfList": "am Ende",
  "filters.menu.dragEndOfGroup": "am Ende der Gruppe",
  "filters.menu.dragEnd": "{{line}} abgelegt",
  "filters.menu.dragCancel": "{{line}} zurückgelegt",
  "filters.menu.cantMoveThere":
    "Gruppen sind höchstens zwei Ebenen tief, daher kann es nicht dorthin",
  "filters.menu.clear": "Filter zurücksetzen",
  "filters.menu.remove": "Entfernen",
  "filters.menu.duplicate": "Duplizieren",
  "filters.menu.none": "Keine Filter.",
  "settingsShell.appGroup.connectToYourAgent": "Mit deinem Agenten verbinden",
  "settingsShell.appGroup.connectToYourAgentDescription":
    "Zeigt einen Ein-Klick-Prompt an, um diese App in Claude, ChatGPT, Codex, Cursor oder CLI-Agenten zu öffnen und zu steuern.",
  "settingsShell.appGroup.googleBrokerRevoke": "Widerrufen",
  "settingsShell.appGroup.googleBrokerAccount": "Google-Konto auswählen",
  "settingsShell.appGroup.googleBrokerAllow": "Auflisten von IDs erlauben",
  "settingsShell.appGroup.googleBroker": "Appübergreifender Google-Zugriff",
  "settingsShell.appGroup.googleBrokerDescription":
    "Erlaube genehmigten Apps, Google-Dienste über Dispatch zu nutzen.",
  "settingsShell.appGroup.googleSuiteConnect": "Google einmal verbinden",
  "settingsShell.appGroup.googleSuiteConnectDescription":
    "Beim Verbinden von Gmail oder Kalender werden beide Berechtigungen zusammen angefragt, sodass dasselbe Google-Konto in Mail und Kalender ohne zweite Anmeldung funktioniert.",
  "googleServices.ready": "Bereit",
  "googleServices.allow": "Zulassen",
  "googleServices.reconnect": "Erneut verbinden",
  "googleServices.retry": "Erneut versuchen",
  "googleServices.loadFailed": "Google-Zugriff konnte nicht geprüft werden.",
  "connectAgent.pillLabel": "Verbinde alle deine Agenten",
  "connectAgent.copiedLabel": "Prompt kopiert",
  "connectAgent.copyFailed": "Prompt konnte nicht kopiert werden",
  "connectAgent.menuItem": "Mit deinem Agenten verbinden",
  "connectAgent.copiedToast":
    "Prompt kopiert — in Claude, ChatGPT, Codex oder deinen Agenten einfügen",
  "connectAgent.pillAriaLabel":
    "Prompt kopieren, um diese App mit deinem Agenten zu verbinden",
  "approvalsTab.askBeforeRowChanges": "Fragen, bevor Agenten Zeilen ändern",
  "approvalsTab.askBeforeRowChangesDescription":
    "Agenten fragen dich, bevor sie Zeilen in einer Sammlung ändern.",
  "approvalsTab.askBeforeRowChangesOverridden":
    "„Keine Genehmigungen“ ist an, daher fragen Agenten nicht.",
  "notifications.title": "Benachrichtigungen",
  "notifications.markAllRead": "Alle als gelesen markieren",
  "notifications.empty": "Noch keine Benachrichtigungen.",
  "notifications.browserPrompt":
    "Erhalte bei neuen Benachrichtigungen einen Systemhinweis.",
  "notifications.enableBrowser": "Aktivieren",
  "notifications.dismiss": "Benachrichtigung ausblenden",
  "notifications.unread_one": "{{count}} ungelesen",
  "notifications.unread_other": "{{count}} ungelesen",
  "notifications.severity.info": "Info",
  "notifications.severity.warning": "Warnung",
  "notifications.severity.critical": "Kritisch",
};

export default messages;
