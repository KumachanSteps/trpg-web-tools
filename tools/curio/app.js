'use strict';
const $=id=>document.getElementById(id);
const qs=(sel,root=document)=>[...root.querySelectorAll(sel)];
const L={
 headerTools:['ヘッダーツール','Header tools','헤더 도구'],
 observatory:['TRPG WEBツール観測所へ戻る','Back to the TRPG Web Tools Observatory','TRPG 웹 도구 관측소로 돌아가기'],
 guide:['使い方','How to use','사용법'],
 usageRules:['利用ルール','Usage rules','이용 규칙'],
 usageBadge:['商用利用OK・頒布時クレジット','Commercial use allowed · Credit when distributing','상업적 이용 가능 · 배포 시 출처 표기'],
 usageAllowed:['作品での利用','Use in your work','작품에 사용'],
 usageWorks:['CURIOから出力した素材は、TRPGシナリオ、ルームデータ、配信、動画、ゲームなどで使えます。加工や、有料・無料を問わず作品への同梱が可能です。事前の申請や報告は不要です。','You can edit CURIO exports and include them in free or paid TRPG scenarios, room data, streams, videos, games, and similar works. No application or notice is required.','CURIO에서 내보낸 소재는 TRPG 시나리오, 룸 데이터, 방송, 영상, 게임 등에 이용할 수 있습니다. 가공하거나 유료·무료 작품에 포함할 수 있으며, 사전 신청이나 신고는 필요 없습니다.'],
 usageStandalone:['素材単体の配布','Standalone asset distribution','소재 단독 배포'],
 usageNoStandalone:['素材そのものを主目的として再配布・販売することは、加工の有無を問わずご遠慮ください。素材集や素材パックへの収録も含みます。','Please refrain from redistributing or selling the assets themselves, including edited versions or inclusion in asset packs.','가공 여부와 관계없이 소재 자체의 재배포·판매는 삼가 주세요. 소재 모음이나 소재 팩에 포함하는 경우도 해당합니다.'],
 creditHeading:['クレジット','Credit','출처 표기'],
 creditRequest:['公開・頒布・収益化する作品に使用する場合は、クレジットの記載をお願いします。有料作品にも使えます。','Please add this credit to public, distributed, or monetized works. You can use the assets in paid works.','공개·배포·수익화하는 작품에는 다음 출처를 표기해 주세요. 유료 작품에도 사용할 수 있습니다.'],
 creditPlacement:['作品説明、配布ページ、Readme、動画・配信の概要欄など、利用者が確認できる場所に記載してください。個人的なセッションや非公開での使用では不要です。','Put the credit where your audience can find it, such as the work description, distribution page, README, or video or stream description. Credit is optional for private use.','작품 설명, 배포 페이지, README, 영상·방송 설명란 등 이용자가 확인할 수 있는 곳에 표시해 주세요. 개인 세션이나 비공개 이용에는 표기가 필요 없습니다.'],
 copyCredit:['コピー','Copy','복사'],
 creditCopied:['クレジットをコピーしました','Credit copied','출처를 복사했습니다'],
 creditCopyFailed:['クレジットの文字を選択してコピーしてください','Select and copy the credit text','출처 문구를 선택해서 복사해 주세요'],
 footerTitle:['利用上の注意','Usage notes','이용 안내'],
 footerAnalytics:['利用状況の把握のため、Google Analyticsで素材の選択や書き出しなどの操作を計測しています。検索語や画像は送信しません。','Google Analytics measures actions such as selecting and exporting assets. Search terms and images are kept in your browser.','Google Analytics로 소재 선택 및 내보내기 등의 사용 현황을 측정합니다. 검색어와 이미지는 브라우저에만 남습니다.'],
 footerPrivacy:['プライバシー','Privacy','개인정보 처리방침'],
 footerAbout:['による個人制作の非公式TRPG支援ツールです。画像の加工と書き出しはブラウザ内で行います。','created this unofficial TRPG tool. Image editing and export run in your browser.','가 개인적으로 제작한 비공식 TRPG 지원 도구입니다. 이미지 편집과 내보내기는 브라우저에서 처리됩니다.'],
 footerUsage:['出力した素材の使用条件とクレジットは、利用ルールをご確認ください。','See the usage rules for output permissions and credit.','소재 사용 조건과 출처 표기 방법은 이용 규칙을 확인해 주세요.'],
 footerTerms:['観測所の利用規約','Observatory terms','관측소 이용 약관'],
 footerFeedback:['不具合報告やご要望は','Send bug reports and suggestions by DM to','버그 신고와 요청은'],
 footerContact:['Xの @KumachanSteps','@KumachanSteps on X','X의 @KumachanSteps'],
 footerFeedbackEnd:['へDMでお送りください。','.','에게 DM으로 보내 주세요.'],

 shareCurio:['X / Twitterで共有','Share on X / Twitter','X / Twitter에 공유'],
 shortcuts:['ショートカット','Keyboard shortcuts','단축키'],
 guideFind:['キーワード・画風・時代・カテゴリで絞り込み、素材を選びます。','Filter by keyword, style, era, or category, then choose an asset.','키워드, 화풍, 시대, 카테고리로 필터링한 뒤 소재를 선택하세요.'],
 guideStates:['破損・血痕のチェックや状態メニューで差分を確認します。両方のチェックで複合差分を絞り込めます。','Use the damage and blood filters or the state menu to view variations. Enable both filters for combined states.','파손·혈흔 필터 또는 상태 메뉴에서 변형을 확인하세요. 두 필터를 켜면 복합 상태를 볼 수 있습니다.'],
 guideExport:['背景や配置を調整し、プレビューのPNG・透過PNG・元の素材を出力します。複数選択するとZIPで一括出力できます。','Adjust the background or placement, then download a preview PNG, a transparent PNG, or the original asset. Select several assets to export them as a ZIP.','배경이나 배치를 조정한 뒤 미리보기 PNG, 투명 PNG 또는 원본 소재를 내려받으세요. 여러 소재를 선택하면 ZIP으로 내보낼 수 있습니다.'],
 shortcutTab:['次・前の操作項目に移動','Move to the next or previous control','다음 또는 이전 조작 항목으로 이동'],
 shortcutActivate:['選択中のボタンを操作','Activate the focused button','포커스된 버튼 실행'],
 shortcutEscape:['開いている案内やサイドパネルを閉じる','Close the open help or side panel','열린 안내 또는 사이드 패널 닫기'],
 'case-closed-short':['閉','Closed','닫힘'],
 'case-open-short':['空','Open','열림'],
 'case-cash-short':['貨幣','Cash','화폐'],
 'case-closed':['閉じた状態','Closed','닫힘'],
 'case-open':['空のケース','Open','열림'],
 'case-cash':['貨幣入り','With cash','화폐 포함'],
 burgundy:['えんじ','Burgundy','버건디'],
 forest:['深緑','Forest','짙은 녹색'],
 amber:['橙','Amber','주황'],
 written:['書き込み','Written','필기'],
 graphite:['塗りつぶし','Scribbled','연필로 칠함'],

 era:['時代','Era','시대'],
 modern:['現代','Modern','현대'],
 '1920s':['1920年代','1920s','1920년대'],
 shared:['時代共通','Any era','시대 공통'],
 access:['鍵・身分証','Keys & ID','열쇠·신분증'],
 money:['金銭・交通','Money & transit','금전·교통'],
 tools:['工具・探索装備','Tools & exploration','도구·탐색 장비'],
 state:['素材の状態','Condition','소품 상태'],
 normal:['通常','Normal','일반'],
 damageOnly:['破損差分','Damage variants','손상 버전'],
 bloodiedOnly:['血痕差分','Bloodstained variants','혈흔 버전'],
 bloodied:['血痕','Bloodstained','혈흔'],
 damageShort:['破損','Damage','손상'],
 damaged:['破損','Damaged','손상'],
 combinedShort:['複合','Both','복합'],
 combinedSuffix:['＋血痕',' + Blood',' + 혈흔'],
 bloodiedShort:['血痕','Blood','혈흔'],
 sharedShort:['共通','Shared','공통'],
 hoverHint:['画像の上で左右に動かして差分を比較','Move across an image to compare conditions','이미지 위에서 좌우로 움직여 상태 비교'],
 tapHint:['画像の下のボタンで差分を比較','Tap below an image to compare conditions','이미지 아래 버튼으로 상태 비교'],
 cracked:['破損・ひび割れ','Cracked','균열'],
 burnt:['破損・焼損','Burned','불에 탐'],
 torn:['破損・裂け','Torn','찢어짐'],
 snapped:['破損・折損','Snapped','부러짐'],
 dented:['破損・へこみと傷','Dented & scratched','찌그러짐·긁힘'],
 'water-damaged':['破損・水濡れ','Water-damaged','침수 손상'],
 bent:['破損・変形と欠け','Bent & chipped','변형·깨짐'],
 frayed:['破損・ほつれと摩耗','Frayed & worn','올 풀림·마모'],
 chipped:['破損・欠け','Chipped','깨짐'],
 'pages-missing':['破損・ページ欠損','Missing pages','페이지 손실'],
 crumbled:['破損・崩れ','Crumbled','부스러짐'],
 shaftBroken:['破損・軸の折損','Broken shaft','축 부러짐'],
 flashlightDamage:['破損・レンズ割れとへこみ','Cracked lens & dents','렌즈 균열·찌그러짐'],
 transparentDownload:['透過PNG','Transparent PNG','투명 PNG'],
 panelDownload:['プレビューのPNG','Preview PNG','미리보기 PNG'],
 system:['システム','System','시스템'],illustration:['イラスト','Illustration','일러스트'],'gothic-horror':['ゴシックホラー','Gothic Horror','고딕 호러'],silhouette:['シルエット','Silhouette','실루엣'],'deep-space':['深宇宙','Deep Space','심우주'],dawn:['夜明け','Dawn','새벽'],switchTheme:['テーマ切り替え','Switch theme','테마 변경'],close:['閉じる','Close','닫기'],background:['背景','Background','배경'],checker:['透過チェッカー','Transparency checker','투명 체크무늬'],style:['画風','Art style','화풍'],favorite:['お気に入り','Favorite','즐겨찾기'],iconPreview:['アイコンプレビュー','Icon preview','아이콘 미리보기'],subtitle:['TRPGアイテム素材工房','TRPG Item Icon Studio','TRPG 아이템 아이콘 공방'],filter:['素材検索','Filters','검색 필터'],searchLabel:['キーワード','Keyword','키워드'],searchPlaceholder:['名前・タグで検索','Search names or tags','이름・태그 검색'],categories:['カテゴリ','Categories','카테고리'],thumbBg:['一覧の背景','Thumbnail background','썸네일 배경'],auto:['自動','Auto','자동'],light:['白','Light','밝게'],dark:['黒','Dark','어둡게'],favorites:['お気に入りのみ','Favorites only','즐겨찾기만'],library:['素材ライブラリ','Asset library','소재 라이브러리'],selectVisible:['表示中を選択','Select visible','표시 전체 선택'],deselectVisible:['表示中を解除','Deselect visible','표시 선택 해제'],loading:['素材を読み込み中…','Loading assets…','소재 불러오는 중…'],selected:['点選択中','selected','개 선택'],clear:['解除','Clear','해제'],batch:['ZIP一括出力','Export ZIP','ZIP 일괄 출력'],editor:['カスタマイズ','Customize','편집'],reset:['リセット','Reset','초기화'],preview:['プレビュー','Preview','미리보기'],artwork:['アイコン','Artwork','아이콘'],iconColor:['アイコン色','Icon color','아이콘 색'],hue:['色相','Hue','색조'],saturation:['彩度','Saturation','채도'],brightness:['明度','Brightness','명도'],stroke:['線幅','Stroke width','선 굵기'],scale:['サイズ','Size','크기'],rotate:['回転','Rotation','회전'],positionX:['X位置','X position','X 위치'],positionY:['Y位置','Y position','Y 위치'],flip:['左右反転','Flip','좌우 반전'],backpanel:['バックパネル','Back panel','배경 패널'],panelTheme:['配色テーマ','Color theme','색상 테마'],modernPalette:['現代イラスト','Modern illustration','현대 일러스트'],periodPalette:['1920年代イラスト','1920s illustration','1920년대 일러스트'],shape:['形状','Shape','모양'],rounded:['角丸','Rounded','둥근 사각형'],square:['正方形','Square','정사각형'],circle:['円形','Circle','원형'],hex:['六角形','Hexagon','육각형'],diamond:['ひし形','Diamond','마름모'],pin:['マップピン','Map pin','지도 핀'],panelColor:['背景色','Panel color','배경색'],opacity:['背景不透明度','Panel opacity','배경 투명도'],frame:['フレーム','Frame','프레임'],frameColor:['フレーム色','Frame color','프레임 색'],frameWidth:['フレーム幅','Frame width','프레임 굵기'],effects:['効果','Effects','효과'],shadow:['ドロップシャドウ','Drop shadow','그림자'],shadowBlur:['ぼかし','Blur','흐림'],resolution:['出力サイズ','Output size','출력 크기'],download:['PNGダウンロード','Download PNG','PNG 다운로드'],original:['元の素材をダウンロード','Download original asset','원본 소재 다운로드'],all:['すべて','All','전체'],noResults:['条件に合う素材がありません。','No assets match your filters.','조건에 맞는 소재가 없습니다.'],evidence:['書類・記録','Documents & records','서류·기록'],electronics:['電子機器・通信','Electronics & communication','전자기기·통신'],daily:['日用品・携行品','Everyday & carry','일상용품·휴대품'],weapons:['武器・防具','Weapons & armor','무기・방어구'],occult:['魔術・怪異','Occult','마술・괴이'],medical:['医療・研究','Medical & research','의료·연구'],assets:['素材','assets','소재'],working:['出力中…','Exporting…','출력 중…'],done:['ダウンロードを開始しました','Download started','다운로드 시작'],failed:['出力に失敗しました。もう一度お試しください。','Export failed. Please try again.','출력에 실패했습니다. 다시 시도하세요.'],loadFailed:['素材を読み込めませんでした。再読み込みしてください。','Could not load assets. Please refresh.','소재를 불러오지 못했습니다. 새로고침하세요.'],transparent:['透過','Transparent','투명'],minimal:['シンプル','Minimal','심플'],nebula:['星雲','Nebula','성운'],antique:['アンティーク','Antique','앤티크'],parchment:['古紙','Parchment','고문서'],horror:['ホラー','Horror','호러'],industrial:['工業','Industrial','산업'],digital:['デジタル','Digital','디지털'],neumorphic:['ニューモフィズム','Neumorphism','뉴모피즘'],bevel:['角落とし','Chamfered','모따기'],folded:['角折れ','Folded corner','접힌 모서리'],mapPin:['マップピン','Map pin','지도 핀']
};
let lang=readStorage('curio-lang','ja'),theme=readStorage('curio-theme','deep-space');
if(!['ja','en','ko'].includes(lang))lang='ja';if(!['dawn','deep-space'].includes(theme))theme='deep-space';
const lngIndex=()=>['ja','en','ko'].indexOf(lang);const tr=k=>L[k]?.[lngIndex()]??k;
const KO={'key':'열쇠','id-card':'신분증','smartphone':'스마트폰','notebook':'수첩','laptop':'노트북','documents':'서류','flashlight':'손전등','handgun':'권총','knife':'나이프','grimoire':'마도서','camera':'카메라','newspaper':'신문','photo':'사진','wallet':'지갑','usb-drive':'USB 메모리','voice-recorder':'녹음기','first-aid-kit':'구급상자','watch':'손목시계','medicine-bottle':'약병','padlock':'자물쇠'};
function readStorage(k,def){try{return JSON.parse(localStorage.getItem(k)??localStorage.getItem(k.replace(/^curio-/,'artifact-')))??def}catch{return def}}
function writeStorage(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
const panelPresets = [
  { id: 'transparent', shape: 'rounded' },
  { id: 'minimal', shape: 'rounded' },
  { id: 'horror', shape: 'square' },
  { id: 'antique', shape: 'circle' },
  { id: 'industrial', shape: 'rounded' },
  { id: 'parchment', shape: 'folded' },
  { id: 'digital', shape: 'bevel' },
  { id: 'nebula', shape: 'rounded' },
  { id: 'neumorphic', shape: 'rounded' },
  { id: 'mapPin', shape: 'pin' },
];
const defaultPanel = panelPresets[1];

// Palette order: modern illustration, 1920s illustration, gothic, silhouette, system.
const panelSwatches = [
  ['#b8c4ce', '#576a7e', '#2c3948', '#e4e8ec', '#5c7c80'],
  ['#dbc9a5', '#af9b75', '#7c6548', '#4f453a', '#968f7a'],
  ['#141619', '#313436', '#525659', '#706b61', '#262b3b'],
  ['#f0e9db', '#b6beb0', '#e0c994', '#b3c5d4', '#b9dbcf', '#e1dbea', '#e9c1b4', '#ffffff'],
  ['#ffffff', '#e2e7ea', '#d2dadd', '#dae8eb', '#f1f2f2', '#bfcad5'],
];
const presetColors = {
  transparent: [['#303946', '#788593']],
  minimal: [['#b8c4ce', '#637887'], ['#d8c6a8', '#877254'], ['#282c2e', '#747c7d'], ['#f0e9db', '#928878'], ['#e2e7ea', '#81939d']],
  horror: [['#707879', '#a7b2ae'], ['#877962', '#c6b28e'], ['#25272a', '#959894'], ['#b6beb0', '#555e52'], ['#b3b9b1', '#576461']],
  antique: [['#b3c4bf', '#987546'], ['#c6b08a', '#9c7136'], ['#292828', '#bca173'], ['#e0c994', '#a17b42'], ['#ddd0aa', '#a68449']],
  industrial: [['#a2b1bb', '#475b69'], ['#b1ab97', '#57584b'], ['#383e43', '#879196'], ['#b3c5d4', '#516c80'], ['#b7c7d0', '#546d79']],
  parchment: [['#e1d6bd', '#8d7d68'], ['#d6bb8f', '#8f6b3e'], ['#332d27', '#96784e'], ['#ead8b4', '#9c8056'], ['#e4d9bf', '#937a58']],
  digital: [['#264b68', '#567ca2'], ['#4b5142', '#827e52'], ['#20333d', '#80b9c2'], ['#b3d5c7', '#36796c'], ['#c7ccdf', '#666e9b']],
  nebula: [['#243b68', '#a0c7ff']],
  neumorphic: [['#cdd7dd', '#8199a8'], ['#d9c9ad', '#9f8965'], ['#30363d', '#667680'], ['#e1dbea', '#9c91ae'], ['#ffffff', '#b9c0c8']],
  mapPin: [['#a6becd', '#415b70'], ['#cdb18b', '#795c39'], ['#272f39', '#9daeba'], ['#e9c1b4', '#996e63'], ['#ffffff', '#8c969f']],
};

function paletteIndex(variant) {
  switch (variant?.style.id) {
    case 'gothic-horror': return 2;
    case 'silhouette': return 3;
    case 'system': return 4;
    default: return variant?.item.era === '1920s' ? 1 : 0;
  }
}

function resolvedColors(state, variant) {
  const colors = presetColors[state.preset];
  const [background, frame] = colors[state.panelTheme ?? paletteIndex(variant)] ?? colors[0];
  const panelColor = state.panelColor ?? background;
  const [red, green, blue] = [1, 3, 5].map(index => parseInt(panelColor.slice(index, index + 2), 16));
  const darkPanel = .2126 * red + .7152 * green + .0722 * blue < 135;
  return {
    panelColor,
    frameColor: state.frameColor ?? frame,
    iconColor: state.iconColor ?? (state.preset === 'transparent'
      ? (variant?.style.id === 'gothic-horror' ? '#ffffff' : '#000000')
      : (darkPanel ? '#f0f3ff' : (state.preset !== 'nebula' && (variant?.style.id === 'silhouette' || variant?.style.id === 'system') ? '#000000' : '#14191c'))),
  };
}

function panelSettings(preset) {
  return {
    preset: preset.id, shape: preset.shape, panelColor: null,
    frameColor: null, iconColor: null, frame: preset.id !== 'transparent', opacity: 100,
  };
}

const defaultState = () => ({
  ...panelSettings(defaultPanel), panelTheme: null, frameWidth: 1, hue: 0, saturation: 100,
  brightness: 100, stroke: 3.2, scale: 100, rotate: 0, posX: 0, posY: 0,
  flip: false, shadow: false, shadowBlur: 5, resolution: 512,
});
let settings=defaultState(),manifest=null,variants=[],active=null,category='all',style='illustration',query='',bgMode='auto',favOnly=false,chosen=new Set(),favorites=new Set(readStorage('curio-favorites',[])),busy=false;
let toastTimer,drawSeq=0;
const PALETTE=['#000000','#ffffff','#eaf2ff','#e5c182','#d57c7c','#86c4b5','#91b9ff','#c8aedf'];
let displayedPalette = -1;
const itemName=item=>lang==='ko'?(item.name.ko??KO[item.legacyId ?? item.id]??item.name.en):item.name[lang]??item.name.en;
let eraFilter = 'all';
let damageOnly = false;
let bloodiedOnly = false;
const damageStates = variant => (variant.states ?? []).filter(state => state.id !== 'bloodied' && state.group !== 'bloodied' && state.group !== 'variation' && state.group !== 'combined');
const combinedStates = variant => (variant.states ?? []).filter(state => state.group === 'combined');
const conditionFiltering = () => damageOnly || bloodiedOnly;
function eligibleStates(variant) {
  if (damageOnly && bloodiedOnly) return combinedStates(variant);
  if (damageOnly) return damageStates(variant);
  if (bloodiedOnly) return (variant.states ?? []).filter(state => state.id === 'bloodied' || state.group === 'bloodied');
  return variant.states ?? [];
}
const bloodiedState = variant => variant.states?.find(state => state.id === 'bloodied');
const formatOf = variant => variant.format ?? (variant.asset.endsWith('.svg') ? 'svg' : 'png');

function matchesCondition(variant) {
  if (!damageOnly && !bloodiedOnly) return true;
  return eligibleStates(variant).length > 0;
}
const stateSelection = new Map();
const selectedState = variant => {
  const saved = stateSelection.get(variant.key);
  if (!conditionFiltering()) return saved;
  const candidates = eligibleStates(variant);
  return candidates.find(state => state.id === saved?.id)
    ?? candidates.find(state => (state.damageId ?? state.id) === (saved?.damageId ?? saved?.id))
    ?? candidates.find(state => saved?.contentId && state.contentId === saved.contentId)
    ?? candidates[0];
};
const selectedEdition = variant => ({ ...variant, ...selectedState(variant) });

function canTintEdition(edition) {
  const style = edition.style.id;
  return style !== 'illustration' && style !== 'gothic-horror'
    && edition.id !== 'bloodied' && edition.renderMode !== 'monochrome' && edition.renderMode !== 'original';
}


function trackCurio(eventName, params) {
  try {
    window.gtag?.('event', eventName, { tool_id: 'curio', ...params });
  } catch {
    // The editor and downloads must work even when analytics is unavailable.
  }
}

function assetAnalytics(edition) {
  return {
    asset_id: edition.item.id,
    asset_category: edition.item.category,
    asset_era: edition.item.era,
    asset_style: edition.style.id,
    asset_state: edition.id ?? 'normal',
  };
}

function trackFilter(filterType, filterValue) {
  trackCurio('curio_filter_change', { filter_type: filterType, filter_value: filterValue });
}

function trackExport(edition, mode, format, options) {
  const params = { ...assetAnalytics(edition), export_mode: mode, output_format: format };
  if (options) {
    params.panel_preset = mode === 'transparent' ? 'transparent' : options.preset;
    params.output_size = String(options.resolution);
  }
  trackCurio('curio_asset_export', params);
}
const batchVariants = () => variants.filter(v => chosen.has(v.key) && matchesCondition(v));

function stateName(variant, state) {
  const entry = variant.states?.find(s => s.id === state);
  if (entry?.group === 'combined') return stateName(variant, entry.damageId) + tr('combinedSuffix');
  if (entry?.contentId && entry.group !== 'variation') return tr(entry.contentId) + ' · ' + tr(entry.group === 'bloodied' ? 'bloodied' : 'damaged');
  if (state === 'normal' && variant.normalLabel) return tr(variant.normalLabel);
  if (state === 'chipped' && variant.item.id.startsWith('screwdriver-')) return tr('shaftBroken');
  if (state === 'dented' && variant.item.id.startsWith('flashlight-')) return tr('flashlightDamage');
  return tr(state);
}

function renderStatePicker(focusState) {
  const group = $('assetState');
  const states = active ? eligibleStates(active) : [];
  $('statePicker').hidden = !states.length;
  group.replaceChildren();
  if (!states.length) return;

  const current = selectedState(active)?.id ?? 'normal';
  const choices = conditionFiltering() ? states : [null, ...states];
  for (const state of choices) {
    const id = state?.id ?? 'normal';
    const control = button(stateName(active, id), 'state-button', () => {
      if (id === current) return;
      setCardCondition(active, state ?? undefined);
      trackCurio('curio_asset_state', assetAnalytics(selectedEdition(active)));
      updateActive(id);
      renderPreview();
    });
    control.setAttribute('aria-pressed', String(id === current));
    control.setAttribute('aria-controls', 'preview');
    group.append(control);
    if (id === focusState) control.focus({ preventScroll: true });
  }
}

const keyOf=(item,s)=>item.id+'/'+s;
function updateThemeLabel() {
  const isDeepSpace = theme === 'deep-space';
  const button = $('themeButton');
  button.title = tr('switchTheme') + ' — ' + tr(isDeepSpace ? 'dawn' : 'deep-space');
  button.setAttribute('aria-label', tr('deep-space'));
  button.setAttribute('aria-checked', String(isDeepSpace));
}
function setTheme(){document.body.className='theme-'+theme;updateThemeLabel();$('themeGlyph').textContent=theme==='dawn'?'☀':'☾';$('curioMark').src='./brand/curio-'+theme+'.svg?v=3.15';$('curioFavicon').href='./brand/curio-'+theme+'-favicon.png';writeStorage('curio-theme',theme)}
function translate(){document.documentElement.lang=lang;document.title='CURIO | '+tr('subtitle');qs('[data-i18n]').forEach(el=>el.textContent=tr(el.dataset.i18n));qs('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',tr(el.dataset.i18nAria)));updateThemeLabel();qs('[data-lang]').forEach(el=>el.classList.toggle('active',el.dataset.lang===lang));$('search').placeholder=tr('searchPlaceholder');$('langButton').setAttribute('aria-label',lang==='ja'?'表示言語 JP。ENに切り替え':lang==='en'?'Language EN. Switch to KR':'표시 언어 KR. JP로 전환');if(manifest){renderCategories();renderTabs();renderGallery();renderPresets();syncControls();updateActive();updateSelection()}writeStorage('curio-lang',lang)}
function button(txt,cls,fn){let el=document.createElement('button');el.type='button';el.className=cls;if(txt!==null)el.textContent=txt;if(fn)el.addEventListener('click',fn);return el}
function catalogCategories(){return [...new Set([...(manifest.categoryOrder??[]),...manifest.items.map(i=>i.category)])]}
function renderCategories(){let box=$('categoryList');box.replaceChildren();const cats=['all',...catalogCategories()];for(let id of cats){let count=id==='all'?manifest.items.length:manifest.items.filter(i=>i.category===id).length;if(!count)continue;let b=button(null,'category-button',()=>{if(category!==id)trackFilter('category',id);category=id;renderCategories();renderGallery();$('gallery').scrollTop=0;closeDrawers()});b.setAttribute('aria-pressed',String(category===id));let t=document.createElement('span');t.textContent=tr(id);let n=document.createElement('small');n.textContent=count;b.append(t,n);box.append(b)}}
const styleName=s=>L[s.id]?tr(s.id):s.name;
function renderTabs(){let box=$('styleTabs');box.replaceChildren();for(let s of [{id:'all',name:tr('all')},...manifest.styles]){let b=button(styleName(s),'',()=>{if(style!==s.id)trackFilter('style',s.id);style=s.id;renderTabs();renderGallery()});b.setAttribute('aria-pressed',String(style===s.id));box.append(b)}}
function visibleVariants(){let q=query.toLocaleLowerCase().trim();return variants.filter(v=>(style==='all'||style===v.style.id)&&(eraFilter==='all'||v.item.era===eraFilter)&&(category==='all'||v.item.category===category)&&matchesCondition(v)&&(!favOnly||favorites.has(v.key))&&(!q||[v.item.id,itemName(v.item),v.item.name.ja,v.item.name.en,v.item.name.ko,KO[v.item.legacyId ?? v.item.id],tr(v.item.era),tr(v.item.category),...(L[v.item.category]??[]),v.style.name,...(L[v.style.id]??[]),...v.item.tags].join(' ').toLocaleLowerCase().includes(q)))}
function thumbBackground(v){if(bgMode==='auto')return v.style.id==='gothic-horror'?'#252d36':v.style.id==='illustration'?'#b4bdc8':'#e9edf2';if(bgMode==='dark')return '#162236';if(bgMode==='light')return '#eef1f5';return 'conic-gradient(#bcc5cf 25%,#e4e9ef 0 50%,#bcc5cf 0 75%,#e4e9ef 0) 0 0 / 14px 14px'}
const cardPreviews = new Map();

function buildAssetCard(variant) {
  const label = itemName(variant.item) + ' — ' + styleName(variant.style);
  const card = document.createElement('article');
  card.className = 'asset-card';
  card.classList.toggle('active', active?.key === variant.key);
  card.classList.toggle('in-batch', chosen.has(variant.key));
  card.dataset.key = variant.key;

  const main = button(null, 'asset-main');
  main.setAttribute('aria-label', label);
  const visual = document.createElement('div');
  visual.className = 'asset-visual';
  visual.style.background = thumbBackground(variant);
  const image = document.createElement('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  visual.append(image);
  const name = document.createElement('span');
  name.className = 'asset-name';
  name.textContent = itemName(variant.item);
  name.title = itemName(variant.item);
  main.append(visual, name);
  if (style === 'all') {
    const styleLabel = document.createElement('span');
    styleLabel.className = 'asset-style-label';
    styleLabel.textContent = styleName(variant.style);
    main.append(styleLabel);
  }
  card.append(main);

  const damage = damageStates(variant);
  const blood = bloodiedState(variant);
  const combined = combinedStates(variant);
  const isCase = variant.item.id === 'aluminum-case-modern';
  const options = [{ id: 'normal', label: isCase ? 'case-closed-short' : variant.normalLabel ?? 'normal' }];
  if (damage.length) options.push({ id: 'damage', label: 'damageShort' });
  if (blood) options.push({ id: 'bloodied', label: 'bloodiedShort' });
  if (combined.length) options.push({ id: 'combined', label: 'combinedShort' });
  for (const state of variant.states ?? []) {
    if (state.group === 'variation') options.push({ id: state.id, label: isCase ? state.id + '-short' : state.id, state });
  }

  if (conditionFiltering()) {
    const id = damageOnly && bloodiedOnly ? 'combined' : damageOnly ? 'damage' : 'bloodied';
    for (let i = options.length - 1; i >= 0; i--) if (options[i].id !== id) options.splice(i, 1);
  }
  const controls = document.createElement('div');
  controls.className = 'card-conditions';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', itemName(variant.item) + ' — ' + tr('state'));
  let hovered = null;

  function stateFor(option) {
    if (option.state) return option.state;
    if (option.id === 'normal') return undefined;
    const current = selectedState(variant);
    if (option.id === 'bloodied') return (variant.states ?? []).find(s => s.contentId && s.contentId === current?.contentId && s.group === 'bloodied') ?? blood;
    if (option.id === 'combined') return combined.find(state => state.id === current?.id || state.damageId === current?.id) ?? combined.find(s => current?.contentId && s.contentId === current.contentId) ?? combined[0];
    return damage.find(state => state.id === current?.id || state.id === current?.damageId) ?? damage.find(s => current?.contentId && s.contentId === current.contentId) ?? damage[0];
  }

  function conditionGroup(state) {
    if (!state) return 'normal';
    return state.group === 'combined' ? 'combined' : state.group === 'bloodied' ? 'bloodied' : state.group === 'variation' || state.id === 'bloodied' ? state.id : 'damage';
  }

  function show(state) {
    const url = state?.thumbnail ?? variant.thumbnail;
    if (image.getAttribute('src') !== url) image.src = url;
    const group = conditionGroup(state);
    for (const selector of controls.children) {
      const groupId = selector.dataset.condition;
      selector.classList.toggle('is-previewed', group === groupId);
      const selected = groupId === conditionGroup(selectedState(variant));
      selector.setAttribute('aria-pressed', String(selected));
    }
  }

  function refresh() {
    hovered = null;
    show(selectedState(variant));
  }

  main.addEventListener('click', event => {
    if (event.detail && hovered) setCardCondition(variant, stateFor(hovered));
    selectAsset(variant, true);
    trackCurio('curio_asset_select', assetAnalytics(selectedEdition(variant)));
  });

  if (options.length > 1 || conditionFiltering()) {
    for (const option of options) {
      const selector = button(tr(option.label), 'card-condition', () => {
        setCardCondition(variant, stateFor(option));
        selectAsset(variant, false);
        trackCurio('curio_asset_state', assetAnalytics(selectedEdition(variant)));
      });
      if (isCase) selector.title = stateName(variant, option.id);
      if (option.id === 'combined') selector.title = stateName(variant, stateFor(option)?.id);
      selector.dataset.condition = option.id;
      controls.append(selector);
    }
    card.append(controls);
    cardPreviews.set(variant.key, refresh);
    visual.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const { left, width } = visual.getBoundingClientRect();
      const index = Math.min(options.length - 1, Math.max(0, Math.floor((event.clientX - left) * options.length / width)));
      const option = options[index];
      if (hovered === option) return;
      hovered = option;
      show(stateFor(option));
    });
    visual.addEventListener('pointerleave', refresh);
  }
  refresh();

  const tools = document.createElement('div');
  tools.className = 'asset-tools';
  const mark = button(chosen.has(variant.key) ? '✓' : '+', 'batch-mark', () => toggleSelected(variant.key));
  mark.setAttribute('aria-pressed', String(chosen.has(variant.key)));
  mark.setAttribute('aria-label', itemName(variant.item) + ' ' + tr('selected'));
  const favorite = button(favorites.has(variant.key) ? '★' : '☆', 'star-mark', () => toggleFavorite(variant.key));
  favorite.setAttribute('aria-pressed', String(favorites.has(variant.key)));
  favorite.setAttribute('aria-label', itemName(variant.item) + ' ' + tr('favorites'));
  tools.append(mark, favorite);
  card.append(tools);
  return card;
}

function setCardCondition(variant, state) {
  if (state) stateSelection.set(variant.key, state);
  else stateSelection.delete(variant.key);
  cardPreviews.get(variant.key)?.();
}

function renderGallery() {
  const list = visibleVariants();
  const gallery = $('gallery');
  gallery.replaceChildren();
  cardPreviews.clear();
  $('resultCount').textContent = list.length + ' / ' + variants.length;
  $('totalNote').textContent = variants.length + ' ' + tr('assets');
  $('conditionHint').hidden = conditionFiltering() || !list.some(variant => variant.states?.length);
  if (conditionFiltering() && (!active || !list.some(v => v.key === active.key))) {
    active = list[0] ?? null;
  } else if (!active && list.length) active = list[0];
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = tr('noResults');
    gallery.append(empty);
  }
  for (const categoryId of catalogCategories()) {
    const group = list.filter(variant => variant.item.category === categoryId);
    if (!group.length) continue;
    const section = document.createElement('section');
    section.className = 'category-section';
    section.dataset.category = categoryId;
    const title = document.createElement('h3');
    title.className = 'category-section-title';
    title.id = 'gallery-category-' + categoryId;
    section.setAttribute('aria-labelledby', title.id);
    const count = document.createElement('span');
    count.textContent = group.length;
    title.append(document.createTextNode(tr(categoryId) + ' '), count);
    const grid = document.createElement('div');
    grid.className = 'asset-grid';
    grid.append(...group.map(buildAssetCard));
    section.append(title, grid);
    gallery.append(section);
  }
  updateSelection();
  updateActive();
  renderPreview();
}

function updateCards(){for(let card of qs('.asset-card')){let k=card.dataset.key;card.classList.toggle('active',k===active?.key);card.classList.toggle('in-batch',chosen.has(k));let b=card.querySelector('.batch-mark');b.textContent=chosen.has(k)?'✓':'+';b.setAttribute('aria-pressed',String(chosen.has(k)));b=card.querySelector('.star-mark');b.textContent=favorites.has(k)?'★':'☆';b.setAttribute('aria-pressed',String(favorites.has(k)))}}
function updateSelection(){const count=batchVariants().length;$('selectedCount').textContent=count;$('clearSelection').disabled=!chosen.size;$('batchDownload').disabled=!count||busy;let visible=visibleVariants();$('selectVisible').disabled=!visible.length;$('selectVisible').textContent=visible.length&&visible.every(v=>chosen.has(v.key))?tr('deselectVisible'):tr('selectVisible')}
function toggleSelected(k){chosen.has(k)?chosen.delete(k):chosen.add(k);updateCards();updateSelection()}
function toggleFavorite(k){favorites.has(k)?favorites.delete(k):favorites.add(k);writeStorage('curio-favorites',[...favorites]);if(favOnly)renderGallery();else updateCards();updateActive()}
function selectAsset(variant, open) {
  active = variant;
  updateCards();
  updateActive();
  renderPreview();
  if (open && window.innerWidth <= 680) openDrawer('editorPanel');
}

function updateActive(focusState) {
  syncPanelSwatches();
  syncControls();
  if (!active) {
    renderStatePicker();
    $('activeName').textContent = tr('noResults');
    $('activeStyle').textContent = '—';
    $('favoriteActive').disabled = true;
    for (const id of ['download','downloadTransparent','downloadOriginal']) $(id).disabled = true;
    return;
  }
  $('favoriteActive').disabled = false;
  renderStatePicker(focusState);
  const edition = selectedEdition(active);
  const illustration = edition.style.id === 'illustration';
  $('activeName').textContent = itemName(active.item);
  $('activeStyle').textContent = styleName(active.style) + ' · ' + formatOf(edition).toUpperCase();
  $('favoriteActive').textContent = favorites.has(active.key) ? '★' : '☆';
  $('favoriteActive').setAttribute('aria-pressed', String(favorites.has(active.key)));
  $('singleColorControls').hidden = !canTintEdition(edition);
  $('hslControls').hidden = !illustration;
  $('strokeControls').hidden = edition.style.id !== 'system' || formatOf(edition) !== 'svg';
  $('download').disabled = busy;
  $('downloadTransparent').disabled = busy;
  $('downloadOriginal').disabled = busy;
}

function shapePath(shape) {
  const path = new Path2D();
  switch (shape) {
    case 'circle':
      path.arc(50, 50, 44, 0, 2 * Math.PI);
      break;
    case 'hex':
      polygon(path, [[50, 5], [89, 27], [89, 73], [50, 95], [11, 73], [11, 27]]);
      break;
    case 'diamond':
      polygon(path, [[50, 5], [95, 50], [50, 95], [5, 50]]);
      break;
    case 'bevel':
      polygon(path, [[16, 6], [84, 6], [94, 16], [94, 84], [84, 94], [16, 94], [6, 84], [6, 16]]);
      break;
    case 'folded':
      polygon(path, [[6, 6], [73, 6], [94, 27], [94, 94], [6, 94]]);
      break;
    case 'pin':
      path.moveTo(50, 95);
      path.bezierCurveTo(43, 88, 12, 61, 12, 43);
      path.bezierCurveTo(12, 22, 29, 6, 50, 6);
      path.bezierCurveTo(71, 6, 88, 22, 88, 43);
      path.bezierCurveTo(88, 61, 57, 88, 50, 95);
      path.closePath();
      break;
    case 'square':
      path.rect(6, 6, 88, 88);
      break;
    default:
      path.roundRect(6, 6, 88, 88, 13);
  }
  return path;
}

function polygon(path, points) {
  const [[x, y], ...remaining] = points;
  path.moveTo(x, y);
  for (const [nextX, nextY] of remaining) path.lineTo(nextX, nextY);
  path.closePath();
}

function shade(hex,amount){let rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return 'rgb('+rgb.map(x=>Math.round(Math.min(255,Math.max(0,x+(amount>0?255-x:x)*amount)))).join(',')+')'}
function seeded(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function panelStroke(ctx, points) {
  ctx.beginPath();
  const [[x, y], ...remaining] = points;
  ctx.moveTo(x, y);
  for (const [nextX, nextY] of remaining) ctx.lineTo(nextX, nextY);
  ctx.stroke();
}

function panelCircle(ctx, x, y, radius, fill = false) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  if (fill) ctx.fill();
  else ctx.stroke();
}

function panelGrain(ctx, color, alpha, density, length) {
  const random = seeded(83);
  for (let i = 0; i < density; i++) {
    const x = random() * 100;
    const y = random() * 100;
    const variation = random();
    ctx.fillStyle = shade(color, i % 2 ? .55 : -.65);
    ctx.globalAlpha = alpha * (.25 + variation * .75);
    ctx.fillRect(x, y, .3 + variation * length, .16 + variation * .23);
  }
}

// Deterministic material strokes, relative to the 100-unit panel canvas.
function materialSpot(ctx,x,y,r,color,alpha) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function materialLine(ctx,points,color,width,alpha=1) {
  ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
  panelStroke(ctx,points);
}
function materialEdge(ctx, color, alpha, inset=6) {
  // A soft patina around the panel without obscuring the icon.
  const g=ctx.createRadialGradient(50,50,27,50,50,65);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,color);
  ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(0,0,100,100);
}
function materialDust(ctx,base,amount,seed,roughness) {
  const r=seeded(seed);
  for(let i=0;i<amount;i++){
    const x=r()*100,y=r()*100,a=r(),b=r(),edge=Math.max(Math.abs(x-50),Math.abs(y-50))/50;
    ctx.globalAlpha=roughness*(.09+a*.34+edge*.35);
    ctx.fillStyle=i%3===0?shade(base,.70):shade(base,-.76);
    ctx.fillRect(x,y,.15+b*.6,.10+r()*.50);
  }
}
function materialMottling(ctx,base,seed,count,strength) {
  const r=seeded(seed);
  for(let i=0;i<count;i++){
    const x=r()*100,y=r()*100,d=2+r()*14;
    const edge=Math.max(Math.abs(x-50),Math.abs(y-50))/50;
    materialSpot(ctx,x,y,d,shade(base,i%3===0?.45:-.57),strength*(.2+edge*.8)*(.3+r()*.7));
  }
}
function drawHorrorMaterial(ctx,base,frameColor,frame,shape) {
  const r=seeded(409);
  materialMottling(ctx,base,144,68,.14);
  materialDust(ctx,base,5200,213,.54);
  materialEdge(ctx,shade(base,-.85),.69);
  // Oxidised iron: irregular pits, flaking surface, diagonal cuts.
  for(let i=0;i<260;i++){
    const x=r()*100,y=r()*100,d=.25+r()*1.5;
    if(Math.max(Math.abs(x-50),Math.abs(y-50))<31&&r()>.34)continue;
    ctx.globalAlpha=.16+r()*.38;ctx.fillStyle=shade(base,-.86);
    ctx.beginPath();
    const a=r()*Math.PI*2;
    for(let k=0;k<6;k++){const t=a+k*Math.PI/3,mag=d*(.45+r()*.75);const px=x+Math.cos(t)*mag,py=y+Math.sin(t)*mag*.72;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}
    ctx.closePath();ctx.fill();
    materialLine(ctx,[[x-d*.8,y+d*.3],[x+d*.5,y+d*.5]],shade(base,.57),.18,.45);
  }
  for(let i=0;i<108;i++){
    const x=r()*100,y=r()*100,edge=Math.max(Math.abs(x-50),Math.abs(y-50));
    if(edge<26&&r()>.16)continue;
    const len=1+r()*(edge>35?16:6),dx=len*(r()>.5?1:-1),dy=len*(-.18-r()*.5);
    materialLine(ctx,[[x,y],[x+dx*.45,y+dy*.55],[x+dx,y+dy]],shade(base,-.8),.22+r()*.3,.38);
    materialLine(ctx,[[x,y+.38],[x+dx,y+dy+.38]],shade(base,.8),.16,.42);
  }
  if(frame&&shape==='square'){
    ctx.globalAlpha=.66;ctx.strokeStyle=shade(frameColor,.38);ctx.lineWidth=.55;ctx.setLineDash([6,2,1,3]);ctx.strokeRect(10,10,80,80);ctx.setLineDash([]);
    for(const [x,y,dx,dy] of [[12,12,1,1],[88,12,-1,1],[12,88,1,-1],[88,88,-1,-1]]){
      materialLine(ctx,[[x,y+dy*8],[x,y],[x+dx*8,y]],shade(frameColor,.5),.9,.86);
    }
  }
}
function drawIndustrialMaterial(ctx,base,frameColor,frame,shape){
  const r=seeded(570);
  // Long directional brushed steel, machined edge and convincing slotted rivets.
  const metal=ctx.createLinearGradient(0,10,0,92);
  metal.addColorStop(0,shade(base,-.22));metal.addColorStop(.17,shade(base,.24));metal.addColorStop(.42,base);metal.addColorStop(.49,shade(base,.1));metal.addColorStop(.78,shade(base,-.22));metal.addColorStop(.9,shade(base,.17));metal.addColorStop(1,shade(base,-.19));
  ctx.globalAlpha=.74;ctx.fillStyle=metal;ctx.fillRect(0,0,100,100);
  for(let i=0;i<1600;i++){
    const x=r()*100,y=r()*100,l=4+r()*42;
    materialLine(ctx,[[x,y],[x+l,y+(r()-.5)*.15]],shade(base,i%3===0?.78:-.55),.06+r()*.17,.07+r()*.15);
  }
  materialDust(ctx,base,1300,61,.19);
  if(shape==='rounded'){
    if(frame){
      ctx.globalAlpha=.98;const bevel=ctx.createLinearGradient(0,0,100,100);bevel.addColorStop(0,shade(frameColor,.65));bevel.addColorStop(.47,frameColor);bevel.addColorStop(1,shade(frameColor,-.64));
      ctx.strokeStyle=bevel;ctx.lineWidth=3.2;ctx.beginPath();ctx.roundRect(8,8,84,84,12);ctx.stroke();
      ctx.strokeStyle=shade(frameColor,-.35);ctx.lineWidth=.45;ctx.beginPath();ctx.roundRect(12,12,76,76,8);ctx.stroke();
      ctx.strokeStyle=shade(base,.63);ctx.lineWidth=.45;ctx.beginPath();ctx.roundRect(12.8,12.8,74.4,74.4,7.5);ctx.stroke();
    }
    for(const [x,y] of [[14,14],[86,14],[14,86],[86,86]]){
      ctx.globalAlpha=.95;ctx.fillStyle=shade(frameColor,-.75);panelCircle(ctx,x+.45,y+.5,3.35,true);
      const screw=ctx.createLinearGradient(x-2,y-2,x+2,y+2);screw.addColorStop(0,shade(base,.75));screw.addColorStop(.48,shade(base,.08));screw.addColorStop(1,shade(frameColor,-.32));ctx.fillStyle=screw;panelCircle(ctx,x,y,2.7,true);
      materialLine(ctx,[[x-1.55,y-1.4],[x+1.5,y+1.4]],shade(frameColor,-.73),.72,.96);
      materialLine(ctx,[[x-1.42,y-.85],[x+1.2,y+1.55]],shade(base,.7),.25,.9);
    }
  }
}
function drawParchmentMaterial(ctx,base,frameColor,frame,shape){
  const r=seeded(869);
  materialMottling(ctx,base,578,90,.14);
  // Fine long paper fibres, irregular foxing and a warm aged perimeter.
  for(let i=0;i<2900;i++){
    const x=r()*100,y=r()*100,l=.25+r()*1.8,t=r()*Math.PI*2;
    materialLine(ctx,[[x,y],[x+Math.cos(t)*l,y+Math.sin(t)*l]],shade(base,i%3===0?.75:-.55),.10+r()*.17,.14+r()*.25);
  }
  // Irregular warm discoloration at the paper edges, distinct from metal corrosion.
  materialEdge(ctx,shade(base,-.48),.37);
  for(let i=0;i<34;i++){
    const side=i%4, pos=8+r()*84, depth=3+r()*7;
    const x=side===0?6+depth:side===1?94-depth:pos;
    const y=side===2?6+depth:side===3?94-depth:pos;
    materialSpot(ctx,x,y,2+r()*8,shade(base,-.50),.08+r()*.15);
  }
  for(let i=0;i<90;i++){
    const x=7+r()*86,y=7+r()*86;
    if(Math.max(Math.abs(x-50),Math.abs(y-50))<30&&r()>.15)continue;
    const d=.12+r()*.45;ctx.globalAlpha=.1+r()*.23;ctx.fillStyle=shade(base,-.64);panelCircle(ctx,x,y,d,true);
  }
  for(let i=0;i<110;i++){
    const side=i%4,x=side===0?7+r()*13:side===1?80+r()*13:7+r()*86,y=side===2?7+r()*13:side===3?80+r()*13:7+r()*86;
    const radius=.18+r()*1.3;
    materialSpot(ctx,x,y,radius,shade(base,-.65),.12+r()*.19);
  }
  if(shape==='folded'){
    // Paper edge compression and short wrinkles, not damage to the object.
    materialLine(ctx,[[9,11],[10,17],[9.5,27],[10,38]],shade(base,-.35),.28,.52);
    materialLine(ctx,[[10,11],[11,18],[10.5,27],[11,38]],shade(base,.63),.30,.54);
    materialLine(ctx,[[15,88],[27,90],[35,89.5]],shade(base,-.35),.35,.52);
    materialLine(ctx,[[7,81],[14,83],[23,83.5],[31,86]],shade(base,-.28),.45,.35);
    materialLine(ctx,[[7,80.4],[14,82.4],[23,82.9],[31,85.4]],shade(base,.72),.36,.55);
    materialLine(ctx,[[88,34],[89,42],[86.5,49]],shade(base,-.24),.35,.36);
    ctx.globalAlpha=.9;ctx.fillStyle=shade(base,-.55);ctx.beginPath();polygon(ctx,[[72,6],[94,6],[94,28],[72,28]]);ctx.fill();
    const fold=ctx.createLinearGradient(73,26,91,8);fold.addColorStop(0,shade(base,-.14));fold.addColorStop(.38,shade(base,.60));fold.addColorStop(1,shade(base,.30));ctx.fillStyle=fold;ctx.beginPath();polygon(ctx,[[73,6],[94,27],[73,27]]);ctx.fill();
    materialLine(ctx,[[73,6],[73,27],[94,27]],shade(base,-.48),.55,.83);
    materialLine(ctx,[[74,7],[74,26],[92,26]],shade(base,.75),.24,.92);
  }
  if(frame){ctx.globalAlpha=.39;ctx.strokeStyle=frameColor;ctx.lineWidth=.38;if(shape==='folded'||shape==='square')ctx.strokeRect(10,10,80,80);}
}
function drawAntiqueMaterial(ctx,base,frameColor,frame,shape){
  const r=seeded(950);
  materialMottling(ctx,base,43,64,.12);
  materialDust(ctx,base,2400,772,.25);
  materialEdge(ctx,shade(base,-.46),.53);
  if(!frame||shape!=='circle')return;
  const gold=ctx.createLinearGradient(13,10,89,90);
  gold.addColorStop(0,shade(frameColor,.70));gold.addColorStop(.24,shade(frameColor,.19));gold.addColorStop(.46,shade(frameColor,-.38));gold.addColorStop(.65,shade(frameColor,.57));gold.addColorStop(1,shade(frameColor,-.48));
  ctx.globalAlpha=1;ctx.strokeStyle=shade(frameColor,-.48);ctx.lineWidth=7.8;panelCircle(ctx,50,50,40.2);
  ctx.strokeStyle=gold;ctx.lineWidth=6.4;panelCircle(ctx,50,50,40.3);
  ctx.lineWidth=.7;ctx.strokeStyle=shade(frameColor,.64);panelCircle(ctx,50,50,43);
  ctx.lineWidth=.9;ctx.strokeStyle=shade(frameColor,-.52);panelCircle(ctx,50,50,37);
  ctx.lineWidth=.52;ctx.strokeStyle=shade(frameColor,.76);panelCircle(ctx,50,50,36.3);
  // Repeating engraved vine / leaf motifs, alternating bright and shaded cuts.
  for(let i=0;i<36;i++){
    ctx.save();ctx.translate(50,50);ctx.rotate(i*Math.PI/18);ctx.translate(0,-40.1);
    ctx.globalAlpha=.92;ctx.strokeStyle=shade(frameColor,-.65);ctx.lineWidth=.45;
    ctx.beginPath();ctx.moveTo(-2.5,1.1);ctx.quadraticCurveTo(-.4,-2.5,2.6,-1);ctx.quadraticCurveTo(.9,2.7,-2.5,1.1);ctx.stroke();
    ctx.strokeStyle=shade(frameColor,.65);ctx.lineWidth=.25;ctx.beginPath();ctx.moveTo(-2.15,1.35);ctx.quadraticCurveTo(.2,-1.95,2.25,-.85);ctx.stroke();ctx.restore();
  }
  for(let i=0;i<110;i++){
    const t=r()*Math.PI*2,d=37+r()*6,x=50+Math.cos(t)*d,y=50+Math.sin(t)*d;
    ctx.globalAlpha=.10+r()*.31;ctx.fillStyle=shade(frameColor,-.8);ctx.fillRect(x,y,.12+r()*.45,.12+r()*.45);
  }

}
const cyberPalettes=[
 ['#264b68','#567ca2','#72efff'], // midnight blue / cyan
 ['#4b5142','#827e52','#f5c46f'], // olive / amber
 ['#20333d','#80b9c2','#c2ffff'], // preserve gothic dark teal reference
 ['#b3d5c7','#36796c','#b9ffe0'], // jade screen / mint
 ['#c7ccdf','#666e9b','#c6caff'], // blue-white / violet
];
function cyberLineColor(settings){
  const custom=settings.frameColor;
  const preset=cyberPalettes.find(p=>p[1]===custom);
  if(preset)return preset[2];
  return shade(custom,.72);
}
function drawCyberMaterial(ctx,base,frameColor,frame,shape,settings){
  const light=(parseInt(base.slice(1,3),16)*.2126+parseInt(base.slice(3,5),16)*.7152+parseInt(base.slice(5,7),16)*.0722)>145;
  const hot=cyberLineColor(settings), rim=light?shade(frameColor,-.38):shade(frameColor,-.58);
  const screen=ctx.createRadialGradient(49,45,4,50,50,66);screen.addColorStop(0,shade(base,.13));screen.addColorStop(.72,base);screen.addColorStop(1,shade(base,-.43));ctx.globalAlpha=1;ctx.fillStyle=screen;ctx.fillRect(0,0,100,100);
  // Low-opacity circuit grid, keeping the artwork area calm.
  for(let i=10;i<95;i+=8){
    materialLine(ctx,[[i,6],[i,94]],frameColor,.18,.19);
    materialLine(ctx,[[6,i],[94,i]],frameColor,.18,.19);
  }
  for(let i=11;i<94;i+=2.2)materialLine(ctx,[[6,i],[94,i]],shade(base,.5),.10,.08);
  if(frame&&shape==='bevel'){
    const inset=new Path2D();polygon(inset,[[18,10],[82,10],[90,18],[90,82],[82,90],[18,90],[10,82],[10,18]]);
    ctx.globalAlpha=1;ctx.strokeStyle=rim;ctx.lineWidth=5.4;ctx.stroke(inset);
    ctx.strokeStyle=frameColor;ctx.lineWidth=1.2;ctx.stroke(inset);
    ctx.strokeStyle=hot;ctx.globalAlpha=.78;ctx.lineWidth=.38;ctx.stroke(inset);
  }
  const paths=[[[13,17],[23,17],[28,22],[36,22]],[[64,78],[73,78],[78,83],[87,83]],[[12,66],[12,74],[18,80]],[[82,20],[88,26],[88,35]]];
  for(const p of paths){
    materialLine(ctx,p,rim,2.6,.72);
    materialLine(ctx,p,hot,2,.18);
    materialLine(ctx,p,hot,.7,1);
    const [x,y]=p[p.length-1];ctx.globalAlpha=1;ctx.fillStyle=rim;panelCircle(ctx,x,y,1.55,true);ctx.fillStyle=hot;panelCircle(ctx,x,y,.74,true);
  }
  for(let i=0;i<5;i++){
    ctx.globalAlpha=.92;ctx.fillStyle=rim;ctx.fillRect(63+4.5*i,14,3.1,2.3);
    ctx.fillStyle=i===4?frameColor:hot;ctx.fillRect(63.55+4.5*i,14.5,2,1.2);
  }
}

function drawPanel(ctx, size, settings) {
  const { preset, shape, panelColor, frameColor, frame, frameWidth, opacity } = settings;
  if (preset === 'transparent') return;
  // Apply opacity once to the entire new panel, including grain and frame.
  // Nebula intentionally retains its existing renderer and opacity behavior.
  if (preset !== 'nebula' && opacity < 100) {
    if (opacity <= 0) return;
    const layer = document.createElement('canvas');
    layer.width = layer.height = size;
    drawPanel(layer.getContext('2d'), size, { ...settings, opacity: 100 });
    ctx.save();
    ctx.globalAlpha *= opacity / 100;
    ctx.drawImage(layer, 0, 0, size, size);
    ctx.restore();
    return;
  }

  const alpha = opacity / 100;
  ctx.save();
  ctx.scale(size / 100, size / 100);
  let path = shapePath(shape);
  if (preset === 'parchment' && shape === 'folded') path = shapePath('square');
  if (preset === 'neumorphic' && shape === 'rounded') {
    path = new Path2D();
    path.roundRect(6, 6, 88, 88, 17);
  }
  if (preset === 'minimal' && shape === 'rounded') {
    path = new Path2D();
    path.roundRect(6, 6, 88, 88, 9);
  }
  ctx.save();
  ctx.clip(path);

  const background = preset === 'nebula'
    ? ctx.createRadialGradient(40, 25, 5, 50, 62, 70)
    : ctx.createRadialGradient(50, 43, 6, 50, 50, 61);
  if (preset === 'nebula') {
    background.addColorStop(0, shade(panelColor, .18));
    background.addColorStop(1, shade(panelColor, -.38));
  } else {
    background.addColorStop(0, shade(panelColor, preset === 'parchment' ? .14 : .07));
    background.addColorStop(.72, panelColor);
    background.addColorStop(1, shade(panelColor, preset === 'horror' ? -.42 : -.19));
  }
  ctx.fillStyle = background;
  ctx.globalAlpha = alpha;
  ctx.fillRect(0, 0, 100, 100);

  const corners = [[12, 12, 1, 1], [88, 12, -1, 1], [12, 88, 1, -1], [88, 88, -1, -1]];
  ctx.strokeStyle = frameColor;
  ctx.fillStyle = frameColor;
  ctx.lineWidth = .55;

  if (preset === 'minimal' && frame && shape === 'rounded') {
    ctx.globalAlpha = alpha * .64;
    ctx.strokeStyle = shade(frameColor, .6);
    ctx.beginPath();
    ctx.roundRect(10, 10, 80, 80, 7);
    ctx.stroke();
  } else if (preset === 'horror') {
    drawHorrorMaterial(ctx,panelColor,frameColor,frame,shape);
  } else if (preset === 'industrial') {
    drawIndustrialMaterial(ctx,panelColor,frameColor,frame,shape);
  } else if (preset === 'antique') {
    drawAntiqueMaterial(ctx,panelColor,frameColor,frame,shape);
  } else if (preset === 'parchment') {
    drawParchmentMaterial(ctx,panelColor,frameColor,frame,shape);
  } else if (preset === 'digital') {
    drawCyberMaterial(ctx,panelColor,frameColor,frame,shape,settings);
  } else if (preset === 'nebula') {
    const random = seeded(83);
    const glow = ctx.createRadialGradient(24, 20, 1, 24, 20, 55);
    glow.addColorStop(0, '#a398e766');
    glow.addColorStop(1, '#0000');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 100, 100);

    ctx.fillStyle = frameColor;
    for (let i = 0; i < 65; i++) {
      const x = random() * 100;
      const y = random() * 100;
      const radius = .15 + random() * .55;
      ctx.globalAlpha = alpha * (.25 + random() * .6);
      panelCircle(ctx, x, y, radius, true);
    }

    ctx.globalAlpha = alpha * .32;
    ctx.lineWidth = .6;
    ctx.save();
    ctx.translate(50, 50);
    ctx.rotate(-.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, 43, 17, 0, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  } else if (preset === 'neumorphic') {
    const relief = ctx.createLinearGradient(11, 10, 90, 91);
    relief.addColorStop(0, shade(panelColor, .72));
    relief.addColorStop(.47, shade(panelColor, .12));
    relief.addColorStop(1, shade(frameColor, -.08));
    ctx.globalAlpha = alpha * .8;
    ctx.strokeStyle = relief;
    ctx.lineWidth = 8;
    ctx.stroke(path);
  } else if (preset === 'mapPin' && shape === 'pin') {
    ctx.globalAlpha = alpha * .8;
    ctx.fillStyle = shade(panelColor, .2);
    panelCircle(ctx, 50, 42, 28, true);
    if (frame) {
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = shade(frameColor, .72);
      panelCircle(ctx, 50, 42, 29);
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = shade(frameColor, -.12);
      panelCircle(ctx, 50, 42, 27.3);
      ctx.lineWidth = .55;
      ctx.strokeStyle = shade(frameColor, .45);
      panelCircle(ctx, 50, 42, 25.8);
    }
    ctx.fillStyle = shade(frameColor, .55);
    panelCircle(ctx, 50, 85, 1.25, true);
  }

  ctx.restore();
  if (frame) {
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameWidth;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  ctx.restore();
}

function renderPresets() {
  const box = $('panelPresets');
  box.replaceChildren();
  for (const preset of panelPresets) {
    const label = tr(preset.id);
    const control = button(null, 'preset', () => {
      if (settings.preset !== preset.id) {
        trackCurio('curio_preset_select', { panel_preset: preset.id });
      }
      applyPreset(preset);
    });
    control.setAttribute('aria-pressed', String(settings.preset === preset.id));
    control.setAttribute('aria-label', label);
    const thumbnail = document.createElement('canvas');
    thumbnail.width = thumbnail.height = 100;
    thumbnail.setAttribute('aria-hidden', 'true');
    const sample = { ...panelSettings(preset), panelTheme: settings.panelTheme };
    drawPanel(thumbnail.getContext('2d'), 100, { ...sample, ...resolvedColors(sample, active), frameWidth: 1 });
    const caption = document.createElement('span');
    caption.textContent = label;
    control.append(thumbnail, caption);
    box.append(control);
  }
}

function applyPreset(preset) {
  Object.assign(settings, panelSettings(preset));
  renderPresets();
  syncControls();
  renderPreview();
}

function syncPanelSwatches() {
  const index = settings.panelTheme ?? paletteIndex(active);
  if (index === displayedPalette) return;
  displayedPalette = index;
  paletteRender('panelPalette', panelSwatches[index], 'panelColor');
  renderPresets();
}
function paletteRender(id,colors,prop){let box=$(id);box.replaceChildren();for(let color of colors){let b=button(null,'',()=>{settings[prop]=color;syncControls();renderPreview()});b.style.setProperty('--swatch',color);b.setAttribute('aria-label',color);b.dataset.color=color;box.append(b)}}
const fields=['iconColor','panelColor','frameColor','shape','hue','saturation','brightness','stroke','scale','rotate','posX','posY','opacity','frame','frameWidth','shadow','shadowBlur','resolution'];
const rangeOutputs={hue:'°',saturation:'%',brightness:'%',stroke:'',scale:'%',rotate:'°',opacity:'%',frameWidth:'%',shadowBlur:'%'};
function syncControls(){const values={...settings,...resolvedColors(settings,active)};for(let id of fields){let el=$(id);if(el.type==='checkbox')el.checked=values[id];else el.value=values[id];if(rangeOutputs[id]!==undefined)$(id+'Value').textContent=values[id]+rangeOutputs[id]}$('flip').setAttribute('aria-pressed',String(values.flip));$('iconHex').textContent=values.iconColor;$('panelHex').textContent=values.panelColor;$('frameHex').textContent=values.frameColor;$('previewDimensions').textContent=values.resolution+' × '+values.resolution+' px';$('panelFields').hidden=values.preset==='transparent';$('frameFields').hidden=!values.frame;for(let [name,prop] of [['inkPalette','iconColor'],['panelPalette','panelColor']])qs('button',$(name)).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===values[prop])))}
const imageCache=new Map(),svgCache=new Map();
function loadImg(url){if(!imageCache.has(url)){imageCache.set(url,new Promise((resolve,reject)=>{let img=new Image();img.onload=()=>resolve(img);img.onerror=()=>{imageCache.delete(url);reject(new Error('Image '+url))};img.src=url}))}return imageCache.get(url)}
async function loadAsset(v,s){if(v.style.id!=='system'||formatOf(v)!=='svg'||s.stroke===3.2)return loadImg(v.asset);let cacheKey=v.asset+'@'+s.stroke;if(!imageCache.has(cacheKey)){imageCache.set(cacheKey,(async()=>{if(!svgCache.has(v.asset)){let r=await fetch(v.asset);if(!r.ok)throw Error('SVG load failed');svgCache.set(v.asset,await r.text())}let xml=svgCache.get(v.asset).replace(/stroke-width="[^"]*"/g,'stroke-width="'+s.stroke+'"');let url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));try{return await new Promise((ok,bad)=>{let img=new Image();img.onload=()=>ok(img);img.onerror=bad;img.src=url})}finally{URL.revokeObjectURL(url)}})().catch(e=>{imageCache.delete(cacheKey);throw e}))}return imageCache.get(cacheKey)}
async function compose(v,s,n,includePanel=true){s={...s,...resolvedColors(s,v)};let canvas=document.createElement('canvas');canvas.width=canvas.height=n;let ctx=canvas.getContext('2d');if(includePanel)drawPanel(ctx,n,s);let img=await loadAsset(v,s);let art=document.createElement('canvas');art.width=art.height=n;let a=art.getContext('2d');a.imageSmoothingQuality='high';if(v.style.id==='illustration')a.filter='hue-rotate('+s.hue+'deg) saturate('+s.saturation+'%) brightness('+s.brightness+'%)';a.drawImage(img,0,0,n,n);a.filter='none';if(canTintEdition(v)){a.globalCompositeOperation='source-in';a.fillStyle=s.iconColor;a.fillRect(0,0,n,n)}ctx.save();let pin=s.preset!=='transparent'&&s.shape==='pin';let scale=s.scale/100*(pin?(s.preset==='mapPin'?.69:.78):1);ctx.translate(n*(.5+s.posX/100),n*(.5+s.posY/100-(pin?(s.preset==='mapPin'?.09:.075):0)));ctx.rotate(s.rotate*Math.PI/180);ctx.scale(s.flip?-scale:scale,scale);if(s.shadow){ctx.shadowColor='#000b';ctx.shadowBlur=n*s.shadowBlur/100;ctx.shadowOffsetY=n*.015}ctx.drawImage(art,-n/2,-n/2,n,n);ctx.restore();return canvas}
async function renderPreview(){let seq=++drawSeq;if(!active){$('preview').getContext('2d').clearRect(0,0,512,512);return;}try{let c=await compose(selectedEdition(active),{...settings},512);if(seq!==drawSeq)return;let ctx=$('preview').getContext('2d');ctx.clearRect(0,0,512,512);ctx.drawImage(c,0,0)}catch(e){console.error(e);toast(tr('failed'))}}
function toast(msg){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500)}
function toBlob(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG export failed')),'image/png'))}
function saveBlob(blob,name){let a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function fileName(edition, suffix, extension) {
  const state = edition.states?.length ? '_' + (edition.id ?? 'normal') : '';
  return edition.item.id + '_' + edition.style.id + state + suffix + '.' + extension;
}

function setBusy(value) {
  busy = value;
  for (const id of ['download', 'downloadTransparent', 'downloadOriginal']) {
    $(id).disabled = value || !active;
  }
  $('batchDownload').disabled = value || !batchVariants().length;
  $('batchDownload').textContent = tr(value ? 'working' : 'batch');
}

async function exportOne(transparent) {
  if (!active || busy) return;
  const edition = selectedEdition(active);
  const options = { ...settings };
  setBusy(true);
  try {
    const canvas = await compose(edition, options, options.resolution, !transparent);
    const suffix = '_' + options.resolution + (transparent ? '_transparent' : '');
    saveBlob(await toBlob(canvas), fileName(edition, suffix, 'png'));
    trackExport(edition, transparent ? 'transparent' : 'edited', 'png', options);
    toast(tr('done'));
  } catch (error) {
    console.error(error);
    toast(tr('failed'));
  } finally {
    setBusy(false);
  }
}

async function original() {
  if (!active || busy) return;
  const edition = selectedEdition(active);
  setBusy(true);
  try {
    let blob;
    if (edition.asset.endsWith('.webp')) {
      const image = await loadImg(edition.asset);
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);
      blob = await toBlob(canvas);
    } else {
      const response = await fetch(edition.asset);
      if (!response.ok) throw Error('Original load failed');
      blob = await response.blob();
    }
    const format = formatOf(edition);
    saveBlob(blob, fileName(edition, '', format));
    trackExport(edition, 'original', format);
    toast(tr('done'));
  } catch (error) {
    console.error(error);
    toast(tr('failed'));
  } finally {
    setBusy(false);
  }
}

const CRC=(()=>{let t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
function crc32(a){let c=0xffffffff;for(let x of a)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zipFile(files){let enc=new TextEncoder(),parts=[],central=[],offset=0,centralLen=0;for(let f of files){let name=enc.encode(f.name),data=f.data,crc=crc32(data);let l=new Uint8Array(30+name.length),lv=new DataView(l.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,0x21,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);l.set(name,30);parts.push(l,data);
let c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,0x21,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);c.set(name,46);central.push(c);offset+=l.length+data.length;centralLen+=c.length}
let end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralLen,true);ev.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/zip'})}
async function exportBatch() {
  if (busy) return;
  const editions = batchVariants().map(selectedEdition);
  const options = { ...settings };
  if (!editions.length) return;
  setBusy(true);
  try {
    const files = [];
    for (const [index, edition] of editions.entries()) {
      $('batchDownload').textContent = (index + 1) + ' / ' + editions.length;
      const canvas = await compose(edition, options, options.resolution);
      const blob = await toBlob(canvas);
      files.push({
        name: fileName(edition, '_' + options.resolution, 'png'),
        data: new Uint8Array(await blob.arrayBuffer()),
      });
    }
    saveBlob(zipFile(files), 'CURIO-' + editions.length + '-icons.zip');
    trackCurio('curio_batch_export', { batch_size: editions.length });
    for (const edition of editions) trackExport(edition, 'batch', 'png', options);
    toast(tr('done'));
  } catch (error) {
    console.error(error);
    toast(tr('failed'));
  } finally {
    setBusy(false);
  }
}
function openDrawer(id){closeDrawers();$(id).classList.add('drawer-open');$('drawerBackdrop').hidden=false}
function closeDrawers(){$('filterPanel').classList.remove('drawer-open');$('editorPanel').classList.remove('drawer-open');$('drawerBackdrop').hidden=true}
function wireHeaderTools() {
  const phone = matchMedia('(max-width: 760px)');
  const dialog = $('mobileHelpDialog');
  const toastHost = $('toast');
  const backdrop = $('drawerBackdrop');
  const seenKey = 'curio-mobile-guide-seen';
  const entries = qs('.header-tools button[aria-controls]').map(trigger => {
    const panel = $(trigger.getAttribute('aria-controls'));
    return {
      trigger, panel,
      clip: panel.querySelector('.header-panel-clip'),
      body: panel.querySelector('.header-panel-body'),
    };
  });
  const guide = entries.find(({ trigger }) => trigger.id === 'openGuide');
  const rules = entries.find(({ trigger }) => trigger.id === 'openRules');
  let activePanel = null;

  function showPanel(entry) {
    if (activePanel) {
      const { panel, trigger, clip, body } = activePanel;
      if (dialog.open) {
        dialog.close();
        clip.append(body);
        backdrop.before(toastHost);
      } else if (panel.contains(document.activeElement)) {
        trigger.focus({ preventScroll: true });
      }
      panel.inert = true;
      panel.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
    activePanel = entry;
    if (!entry) return;

    if (phone.matches) {
      dialog.setAttribute('aria-labelledby', entry.panel.getAttribute('aria-labelledby'));
      dialog.append(entry.body, toastHost);
      dialog.showModal();
      if (entry === guide) writeStorage(seenKey, true);
    } else {
      entry.panel.inert = false;
      entry.panel.classList.add('is-open');
    }
    entry.trigger.setAttribute('aria-expanded', 'true');
  }

  function syncPanelMode() {
    for (const { trigger, panel } of [guide, rules]) {
      trigger.setAttribute('aria-controls', phone.matches ? dialog.id : panel.id);
      if (phone.matches) trigger.setAttribute('aria-haspopup', 'dialog');
      else trigger.removeAttribute('aria-haspopup');
    }
  }

  for (const entry of entries) {
    entry.trigger.addEventListener('click', () => showPanel(activePanel === entry ? null : entry));
    entry.body.querySelector('.header-panel-close').addEventListener('click', () => showPanel(null));
  }
  phone.addEventListener('change', () => {
    showPanel(null);
    syncPanelMode();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    showPanel(null);
  });
  $('footerRules').addEventListener('click', event => {
    event.preventDefault();
    showPanel(rules);
    if (!phone.matches) {
      $('rulesTitle').focus({ preventScroll: true });
      document.querySelector('.topbar').scrollIntoView();
    }
  });
  $('copyCredit').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('creditText').textContent.trim());
      toast(tr('creditCopied'));
    } catch {
      toast(tr('creditCopyFailed'));
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || dialog.open) return;
    if (!backdrop.hidden) closeDrawers();
    else if (activePanel) showPanel(null);
  });
  syncPanelMode();
  if (phone.matches && !readStorage(seenKey, false)) showPanel(guide);
}
function wire(){setTheme();$('themeButton').onclick=()=>{theme=theme==='dawn'?'deep-space':'dawn';setTheme()};$('langButton').onclick=()=>{lang=['ja','en','ko'][(lngIndex()+1)%3];translate()};$('search').oninput=e=>{query=e.target.value;renderGallery()};$('onlyFavorites').onclick=()=>{favOnly=!favOnly;$('onlyFavorites').setAttribute('aria-pressed',String(favOnly));renderGallery()};for(let b of qs('[data-bgmode]'))b.onclick=()=>{bgMode=b.dataset.bgmode;for(let el of qs('[data-bgmode]'))el.setAttribute('aria-pressed',String(el===b));renderGallery()};
$('selectVisible').onclick=()=>{let v=visibleVariants(),all=v.every(a=>chosen.has(a.key));for(let a of v)all?chosen.delete(a.key):chosen.add(a.key);updateCards();updateSelection()};$('clearSelection').onclick=()=>{chosen.clear();updateCards();updateSelection()};$('favoriteActive').onclick=()=>{if(active)toggleFavorite(active.key)};
for(let id of fields){let el=$(id);el.addEventListener(el.type==='checkbox'||el.type==='number'||el.tagName==='SELECT'?'change':'input',()=>{let value=el.type==='checkbox'?el.checked:el.type==='range'||el.type==='number'||id==='resolution'?Number(el.value):el.value;if(el.type==='number')value=Math.min(Number(el.max),Math.max(Number(el.min),value));settings[id]=value;syncControls();renderPreview()})}
$('flip').onclick=()=>{settings.flip=!settings.flip;syncControls();renderPreview()};$('reset').onclick=()=>{settings=defaultState();$('panelTheme').value='auto';syncPanelSwatches();renderPresets();syncControls();renderPreview()};$('download').onclick=()=>exportOne(false);$('downloadTransparent').onclick=()=>exportOne(true);$('downloadOriginal').onclick=original;$('batchDownload').onclick=exportBatch;$('openFilters').onclick=()=>openDrawer('filterPanel');$('closeFilters').onclick=closeDrawers;$('closeEditor').onclick=closeDrawers;$('drawerBackdrop').onclick=closeDrawers;window.addEventListener('resize',()=>{if(window.innerWidth>900)closeDrawers();else if(window.innerWidth>680&&$('editorPanel').classList.contains('drawer-open'))closeDrawers()});paletteRender('inkPalette',PALETTE,'iconColor');syncPanelSwatches();syncControls();translate()}
function wireConditions() {
  const eraButtons = qs('[data-era]', $('eraFilter'));
  for (const control of eraButtons) {
    control.addEventListener('click', () => {
      if (eraFilter === control.dataset.era) return;
      eraFilter = control.dataset.era;
      trackFilter('era', eraFilter);
      for (const button of eraButtons) button.setAttribute('aria-pressed', String(button === control));
      if (manifest) renderGallery();
    });
  }
  $('damageOnly').addEventListener('change', event => {
    damageOnly = event.target.checked;
    trackFilter('damage', damageOnly ? 'on' : 'off');
    if (manifest) renderGallery();
  });
  $('bloodiedOnly').addEventListener('change', event => {
    bloodiedOnly = event.target.checked;
    trackFilter('bloodied', bloodiedOnly ? 'on' : 'off');
    if (manifest) renderGallery();
  });
  $('panelTheme').addEventListener('change', event => {
    const selected = event.target.value;
    settings.panelTheme = selected === 'auto' ? null : Number(selected);
    settings.panelColor = null;
    settings.frameColor = null;
    syncPanelSwatches();
    syncControls();
    renderPreview();
  });
}

async function init(){wire();wireConditions();wireHeaderTools();try{const r=await fetch('./manifest.json?v=3.62');if(!r.ok)throw Error('Manifest missing');manifest=await r.json();variants=manifest.items.flatMap(item=>item.variants.map(v=>({...v,item,style:manifest.styles.find(s=>s.id===v.style),key:keyOf(item,v.style)})));active=variants.find(v=>v.item.id==='key-modern'&&v.style.id==='illustration')??variants[0];renderCategories();renderTabs();renderGallery();updateActive();syncControls();await renderPreview()}catch(e){console.error(e);$('gallery').textContent=tr('loadFailed')}}
init();
