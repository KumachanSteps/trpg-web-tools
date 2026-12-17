window.TRPG_PORTAL_I18N = {
  defaultLanguage: "ja",

  ui: {
    ja: {
      meta: {
        title: "TRPG WEBツール観測所",
        description:
          "TRPGをもっと楽しく手軽に。セッション準備・ログ解析・卓報告・シナリオ整理を支援するWebツール観測所です。",
      },
      header: {
        eyebrow: "TRPG セッション支援ツール",
        subtitle: "TRPG WEBツール観測所",
        mobileSubtitle: "ツール観測所",
      },
      hero: {
        purpose: "セッション準備からログ整理・卓報告まで使えるTRPGツール集。",
        label: "自作TRPG Webツール集",
        title: "TRPG WEBツール観測所",
        postButton: "TRPG WEBツール観測所 を Post する",
        followButton: "Xで@KumachanSteps をフォロー",
        gift: "ギフト",
        lead:
          "ここはTRPGをもっと楽しく手軽に！セッション準備・ログ解析・卓報告・シナリオ整理を支援するツールサイトです。星図のように並ぶツールの中から、ぜひ目的に合うものをお使いください✨",
      },
      nav: {
        qa: "Q&A",
        x: "X",
        info: "INFORMATIONを開く",
        cycleLanguage: "表示言語 {current}。{next}に切り替え",
      },
      intro: {
        author: "作者のXプロフィール",
        post: "Xの投稿画面を開く",
        share: "サイトURLをコピー",
        shareUrl: "共有用サイトURL",
        copied: "サイトURLをコピーしました。",
        copyManual: "表示されたURLを選んでコピーしてください。",
        close: "閉じる",
        prepare: "卓の準備",
        prepareDetail: "室内図や、動く背景・文字素材を作れます。",
        play: "セッション中",
        playDetail: "チャットパレットを整えたり、ダイスの結果を集計したりできます。",
        after: "卓が終わったら",
        afterDetail: "セッションログを整理し、卓報告の文章を作れます。",
        find: "一覧では、作りたいものを検索するか「卓前」「卓中」「卓後」などで絞り込めます。",
        browse: "ツール一覧を見る",
        motionStop: "演出を停止",
      },
      view: { label: "ツールの表示形式", grid: "グリッド表示", list: "リスト表示" },
      search: {
        placeholder: "ツールを検索...",
        label: "ツール検索",
        filters: "ツールの絞り込み",
        results: "検索結果 {count}件",
        groupCount: "{count}件",
      },
      status: {
        available: "使用可能",
        production: "開発中",
        preparing: "公開準備中",
        idea: "アイデア",
      },
      filterLabels: { preSession: "卓前", duringSession: "卓中", postSession: "卓後", gmSupport: "GM支援", plSupport: "PL支援" },
      categories: {
        all: "すべて",
        label: "ツールのカテゴリ",
        preSession: "卓前",
        duringSession: "卓中",
        postSession: "卓後",
        gmSupport: "GM支援",
        plSupport: "PL支援",
        badgeLabel: "利用タイミング・支援バッジ",
      },
      mode: {
        switchToDawn: "Dawn",
        switchToDeepSpace: "Deep Space",
        ariaToDawn: "Dawnモードに切り替え",
        ariaToDeepSpace: "Deep Spaceモードに切り替え",
        current: "現在: {theme}",
      },
      example: {
        open: "例を見る",
        openFor: "{tool}の例を見る",
        screen: "画面例",
        output: "出力例",
        unavailable: "作例を読み込めませんでした。",
      },
      toolAction: {
        open: "ツールを開く →",
        comingSoon: "Coming Soon",
        developmentPreview: "デザインだけ先に見る",
      },
      empty: {
        clearCategory: "{category}を解除",
        clearAll: "すべてリセット",
        title: "該当するツールがありません",
        text: "検索キーワードまたはカテゴリ条件に一致するツールが見つかりませんでした。",
        resetHint: "検索欄を空にするか、カテゴリの「ALL」を選んでください。",
      },
      dev: {
        filter: "DEVのみ",
        pageTitle: "（開発ページ）TRPG WEBツール観測所",
        bannerTitle: "Developer Preview",
        bannerText: "未公開・構想段階のツールも起動できる開発者用ポータルです。仕様変更や削除の可能性があります。",
        stageLabel: "開発段階",
        memoLabel: "Devメモ",
        saveDraft: "下書きを保存",
        exportJson: "公開反映用JSONをエクスポート",
        resetDraft: "下書きをリセット",
        stages: {
          concept: "構想",
          mockup: "モックアップ",
          prototype: "プロトタイプ",
          testing: "検証中",
        },
      },
      info: {
        about: {
          title: "About",
          body1:
            "TRPG WEBツール観測所は、TRPGのセッション準備、ログ整理、卓報告、シナリオ情報管理を補助するための個人制作Webツール集です。",
          body2:
            "KP/GM・PLそれぞれの作業を少し軽くし、遊んだ卓の記録や次のセッション準備につなげることを目的としています。",
          body3:
            "開発や設計補助にはChatGPTを使用しており、UI案・文章整理・コード作成支援などを取り入れながら制作しています。",
        },
        status: {
          title: "Status",
          availableTitle: "使用可能",
          availableBody: "現在公開中で、実際に利用できるツールです。",
          productionTitle: "開発中",
          productionBody:
            "基本設計またはUIを作成中のツールです。ページが存在する場合は、先にデザインや操作感を確認できます。",
          ideaTitle: "アイデア",
          ideaBody:
            "今後制作予定の構想段階のツールです。内容や仕様は変更される可能性があります。",
        },
        notes: {
          title: "Notes",
          body1:
            "本サイトのツールは、基本的にブラウザ上で動作する個人制作の補助ツールです。",
          body2:
            "セッションログ、キャラクター情報、秘匿情報などを扱う場合は、公開範囲やネタバレに注意してご利用ください。",
          body3:
            "一部のツールでは、入力内容やお気に入り情報をブラウザの localStorage に保存する場合があります。このデータは利用中のブラウザ内に保存されるため、別端末や別ブラウザには自動で引き継がれません。",
          body4:
            "各TRPGシステム、シナリオ、外部サービスの利用規約・権利表記については、利用者自身でご確認ください。",
          body5:
            "本サイトで使用している一部アイコンは、るた様に制作いただいたものです。",
        },
      },
      siteLinks: {
        label: "サイト案内",
        feedback: "不具合報告・要望",
        changelog: "更新履歴",
        contact: "Q&A・不具合報告・要望",
        privacy: "プライバシー",
        terms: "利用規約・免責事項",
      },
      footer: {
        copy: "© TRPG WEBツール観測所 / Created for TRPG Session Support",
        iconCredit: "アイコン制作者：るた様",
      },
    },

    en: {
      meta: {
        title: "TRPG Web Tools Observatory",
        description:
          "Make TRPG sessions more fun and easier to prepare. This tool site supports session prep, log analysis, session reports, and scenario organization.",
      },
      header: {
        eyebrow: "TRPG SESSION SUPPORT TOOLS",
        subtitle: "TRPG Web Tools Observatory",
        mobileSubtitle: "Tools Observatory",
      },
      hero: {
        purpose: "TRPG tools for session prep, log management, and session reports.",
        label: "Custom TRPG Web Tool Suite",
        title: "TRPG Web Tools Observatory",
        postButton: "Post TRPG Web Tools Observatory",
        followButton: "Follow @KumachanSteps on X",
        gift: "Gifts",
        lead:
          "Make TRPG sessions more fun and easier to prepare. This tool site supports session prep, log analysis, session reports, and scenario organization. Choose the tool that fits your purpose from the constellation below ✨",
      },
      nav: {
        qa: "Q&A",
        x: "X",
        info: "Open information",
        cycleLanguage: "Display language {current}. Switch to {next}",
      },
      intro: {
        author: "Creator’s X profile",
        post: "Open the X post composer",
        share: "Copy site URL",
        shareUrl: "Site URL for sharing",
        copied: "Site URL copied.",
        copyManual: "Select and copy the URL shown here.",
        close: "Close",
        prepare: "Prepare for a session",
        prepareDetail: "Make indoor maps, animated backgrounds, and animated text assets.",
        play: "During a session",
        playDetail: "Format chat palettes or tally dice results.",
        after: "After a session",
        afterDetail: "Organize session logs and draft a session report.",
        find: "Search for what you want to make, or filter the list by when you need it.",
        browse: "Browse tools",
        motionStop: "Stop effects",
      },
      view: { label: "Tool view", grid: "Grid view", list: "List view" },
      search: {
        placeholder: "Search tools...",
        label: "Search tools",
        filters: "Tool filters",
        results: "Results: {count}",
        groupCount: "{count} tools",
      },
      status: {
        available: "Available",
        production: "In Development",
        preparing: "Preparing",
        idea: "Idea",
      },
      filterLabels: { preSession: "Before", duringSession: "During", postSession: "After", gmSupport: "GM", plSupport: "PL" },
      categories: {
        all: "All",
        label: "Tool categories",
        preSession: "Before Session",
        duringSession: "During Session",
        postSession: "After Session",
        gmSupport: "GM Support",
        plSupport: "PL Support",
        badgeLabel: "Timing and support badges",
      },
      mode: {
        switchToDawn: "Dawn",
        switchToDeepSpace: "Deep Space",
        ariaToDawn: "Switch to dawn mode",
        ariaToDeepSpace: "Switch to deep space mode",
        current: "Now: {theme}",
      },
      example: {
        open: "View example",
        openFor: "View example for {tool}",
        screen: "Screen example",
        output: "Output example",
        unavailable: "The example could not load.",
      },
      toolAction: {
        open: "Open Tool →",
        comingSoon: "Coming Soon",
        developmentPreview: "Preview the design first",
      },
      empty: {
        clearCategory: "Clear {category}",
        clearAll: "Reset all",
        title: "No tools found",
        text: "Search keyword or category filter did not match any tool.",
        resetHint: "Clear the search field or select the ALL category.",
      },
      dev: {
        filter: "DEV only",
        pageTitle: "(Developer Page) TRPG Web Tools Observatory",
        bannerTitle: "Developer Preview",
        bannerText: "Developer portal for opening unpublished or idea-stage tools. Specifications may change or be removed.",
        stageLabel: "Stage",
        memoLabel: "Dev memo",
        saveDraft: "Save draft",
        exportJson: "Export public JSON",
        resetDraft: "Reset draft",
        stages: {
          concept: "Concept",
          mockup: "Mockup",
          prototype: "Prototype",
          testing: "Testing",
        },
      },
      info: {
        about: {
          title: "About",
          body1:
            "TRPG Web Tools Observatory is a personal collection of browser-based tools for TRPG session preparation, log organization, session reports, and scenario information management.",
          body2:
            "It is designed to make KP/GM and player workflows a little lighter and to help connect played sessions with future preparation.",
          body3:
            "ChatGPT is used as a development and design support tool, including UI planning, wording refinement, and code drafting assistance.",
        },
        status: {
          title: "Status",
          availableTitle: "Available",
          availableBody: "Tools that are currently published and ready to use.",
          productionTitle: "In Development",
          productionBody:
            "Tools currently under design or implementation. If a page exists, you may be able to preview the design or interaction first.",
          ideaTitle: "Idea",
          ideaBody:
            "Tool concepts planned for future development. Details and specifications may change.",
        },
        notes: {
          title: "Notes",
          body1:
            "These tools are personal support utilities that generally run in the browser.",
          body2:
            "When handling session logs, character information, hidden handouts, or spoiler-sensitive data, please be mindful of visibility and disclosure.",
          body3:
            "Some tools may store input or favorite data in the browser's localStorage. This data stays within the browser you use and does not automatically transfer to other devices or browsers.",
          body4:
            "Please check the terms, licenses, and rights notices of each TRPG system, scenario, and external service you use with these tools.",
          body5:
            "Some icons used on this site were created by Ruta.",
        },
      },
      siteLinks: {
        label: "Site information",
        feedback: "Feedback",
        changelog: "Changelog",
        contact: "Q&A / Bug Reports / Requests",
        privacy: "Privacy",
        terms: "Terms & Disclaimer",
      },
      footer: {
        copy: "© TRPG Web Tools Observatory / Created for TRPG Session Support",
        iconCredit: "Icon creator: Ruta",
      },
    },

    ko: {
      meta: {
        title: "TRPG 웹 도구 관측소",
        description:
          "TRPG를 더 즐겁고 간편하게. 세션 준비, 로그 분석, 세션 후기 작성, 시나리오 정리를 지원하는 웹 도구 모음입니다.",
      },
      header: {
        eyebrow: "TRPG 세션 지원 도구",
        subtitle: "TRPG 웹 도구 관측소",
        mobileSubtitle: "도구 관측소",
      },
      hero: {
        purpose: "세션 준비부터 로그 정리, 세션 보고까지 돕는 TRPG 도구 모음입니다.",
        label: "직접 만든 TRPG 웹 도구 모음",
        title: "TRPG 웹 도구 관측소",
        postButton: "TRPG 웹 도구 관측소 공유하기",
        followButton: "X에서 @KumachanSteps 팔로우",
        gift: "선물",
        lead:
          "TRPG를 더 즐겁고 간편하게! 세션 준비, 로그 분석, 세션 후기 작성, 시나리오 정리를 지원하는 도구 사이트입니다. 별자리처럼 펼쳐진 도구 중 목적에 맞는 도구를 이용해 보세요 ✨",
      },
      nav: { qa: "Q&A", x: "X", info: "이용 안내 열기", cycleLanguage: "표시 언어 {current}. {next}(으)로 전환" },
      intro: {
        author: "제작자 X 프로필",
        post: "X 게시 화면 열기",
        share: "사이트 URL 복사",
        shareUrl: "공유용 사이트 URL",
        copied: "사이트 URL을 복사했습니다.",
        copyManual: "표시된 URL을 선택해 복사하세요.",
        close: "닫기",
        prepare: "세션 준비",
        prepareDetail: "실내 지도와 움직이는 배경 및 글자 소재를 만들 수 있어요.",
        play: "세션 중",
        playDetail: "채팅 팔레트를 정리하거나 주사위 결과를 집계할 수 있어요.",
        after: "세션 후",
        afterDetail: "세션 로그를 정리하고 후기에 쓸 글을 만들 수 있어요.",
        find: "만들고 싶은 것을 검색하거나 세션 전·중·후 등의 조건으로 도구를 찾아보세요.",
        browse: "도구 목록 보기",
        motionStop: "장식 애니메이션 끄기",
      },
      view: { label: "도구 표시 방식", grid: "그리드 보기", list: "목록 보기" },
      search: {
        placeholder: "도구 검색...",
        label: "도구 검색",
        filters: "도구 필터",
        results: "검색 결과 {count}개",
        groupCount: "{count}개",
      },
      status: {
        available: "사용 가능",
        production: "개발 중",
        preparing: "공개 준비 중",
        idea: "아이디어",
      },
      filterLabels: { preSession: "세션 전", duringSession: "세션 중", postSession: "세션 후", gmSupport: "GM 지원", plSupport: "PL 지원" },
      categories: {
        all: "전체",
        label: "도구 카테고리",
        preSession: "세션 전",
        duringSession: "세션 중",
        postSession: "세션 후",
        gmSupport: "GM 지원",
        plSupport: "PL 지원",
        badgeLabel: "이용 시점 및 지원 대상 배지",
      },
      mode: {
        switchToDawn: "Dawn",
        switchToDeepSpace: "Deep Space",
        ariaToDawn: "Dawn 모드로 전환",
        ariaToDeepSpace: "Deep Space 모드로 전환",
        current: "현재: {theme}",
      },
      example: {
        open: "예시 보기",
        openFor: "{tool} 예시 보기",
        screen: "화면 예시",
        output: "출력 예시",
        unavailable: "예시를 불러오지 못했습니다.",
      },
      toolAction: {
        open: "도구 열기 →",
        comingSoon: "준비 중",
        developmentPreview: "디자인 미리 보기",
      },
      empty: {
        clearCategory: "{category} 해제",
        clearAll: "모두 초기화",
        title: "해당하는 도구가 없습니다",
        text: "검색어나 카테고리 조건과 일치하는 도구를 찾지 못했습니다.",
        resetHint: "검색창을 비우거나 카테고리에서 ‘ALL’을 선택하세요.",
      },
      dev: {
        filter: "DEV만 보기",
        pageTitle: "(개발자 페이지) TRPG 웹 도구 관측소",
        bannerTitle: "Developer Preview",
        bannerText: "미공개 또는 아이디어 단계의 도구도 실행할 수 있는 개발자용 포털입니다. 사양이 변경되거나 삭제될 수 있습니다.",
        stageLabel: "개발 단계",
        memoLabel: "개발 메모",
        saveDraft: "초안 저장",
        exportJson: "공개용 JSON 내보내기",
        resetDraft: "초안 초기화",
        stages: {
          concept: "구상",
          mockup: "목업",
          prototype: "프로토타입",
          testing: "검증 중",
        },
      },
      info: {
        about: {
          title: "About",
          body1: "TRPG 웹 도구 관측소는 TRPG 세션 준비, 로그 정리, 세션 후기 작성, 시나리오 정보 관리를 돕는 개인 제작 웹 도구 모음입니다.",
          body2: "KP/GM과 플레이어의 작업 부담을 조금 줄이고, 플레이한 세션의 기록을 다음 세션 준비로 이어 가는 것을 목표로 합니다.",
          body3: "개발과 설계 보조에 ChatGPT를 활용하며, UI 구상, 문구 정리, 코드 작성 지원 등을 받아 제작하고 있습니다.",
        },
        status: {
          title: "Status",
          availableTitle: "사용 가능",
          availableBody: "현재 공개되어 실제로 이용할 수 있는 도구입니다.",
          productionTitle: "개발 중",
          productionBody: "기본 설계 또는 UI를 제작 중인 도구입니다. 페이지가 있는 경우 디자인이나 조작감을 먼저 확인할 수 있습니다.",
          ideaTitle: "아이디어",
          ideaBody: "앞으로 제작할 예정인 구상 단계의 도구입니다. 내용과 사양은 변경될 수 있습니다.",
        },
        notes: {
          title: "Notes",
          body1: "이 사이트의 도구는 기본적으로 브라우저에서 작동하는 개인 제작 보조 도구입니다.",
          body2: "세션 로그, 캐릭터 정보, 비공개 핸드아웃, 스포일러가 포함된 정보를 다룰 때는 공개 범위에 주의해 주세요.",
          body3: "일부 도구는 입력 내용이나 즐겨찾기 정보를 브라우저의 localStorage에 저장합니다. 이 데이터는 사용 중인 브라우저에만 저장되며 다른 기기나 브라우저로 자동 이전되지 않습니다.",
          body4: "각 TRPG 시스템, 시나리오 및 외부 서비스의 이용 약관과 권리 표시는 이용자가 직접 확인해 주세요.",
          body5: "이 사이트에서 사용하는 일부 아이콘은 Ruta 님이 제작했습니다.",
        },
      },
      siteLinks: {
        label: "사이트 안내",
        feedback: "오류 신고·요청",
        changelog: "업데이트 내역",
        contact: "Q&A / 오류 신고 / 요청",
        privacy: "개인정보 처리방침",
        terms: "이용 약관 및 면책 사항",
      },
      footer: {
        copy: "© TRPG 웹 도구 관측소 / Created for TRPG Session Support",
        iconCredit: "아이콘 제작: Ruta",
      },
    },
  },

  statuses: {
    available: {
      className: "status-available",
      icon: "✓",
    },
    production: {
      className: "status-production",
      icon: "⚙",
    },
    preparing: {
      className: "status-preparing",
      icon: "…",
    },
    idea: {
      className: "status-idea",
      icon: "✦",
    },
  },

  tools: [],
};
