# 기술 요구사항 정의서 (TRD) - HTML/CSS/JS 스택 버전
**프로젝트명:** 프리미엄 수제 호두파이 전문 카페 홍보 및 커머스 연동 랜딩 페이지 구축  
**작성일자:** 2026-05-18  

---

## 1. 개발 환경 및 기술 스택 (Tech Stack)
커스텀 디자인 시스템 반영과 프론트엔드 성능 극대화를 위해 순수 웹 표준 기술 스택을 채택합니다.

* **Language & 핵심 스택:** HTML5, CSS3, Vanilla JavaScript (ES6+)
* **디자인/스타일링 프레임워크:** 전처리 가공 없이 순수 CSS3 사용 (혹은 필요에 따라 가벼운 CSS 방법론인 BEM 규격 준수)
* **배포 및 호스팅 (Hosting):** Vercel, Netlify, 또는 GitHub Pages (정적 페이지 웹 호스팅 최적화)
* **도메인 (Domain):** 외부 대행사(가비아 등)에서 구입한 독립 도메인(`www.hodu-cafe.com`) 배포 플랫폼 DNS 설정 연동

---

## 2. 시스템 아키텍처 및 디렉토리 구조 (Directory Structure)
정적 랜딩 페이지 특성에 맞춰 가볍고 직관적인 파일 구조로 설계합니다.

```text
hodu-pie-landing/
│
├── index.html          # 메인 랜딩 페이지 마크업 (정적 HTML)
│
├── css/
│   ├── reset.css       # 브라우저 기본 스타일 초기화
│   └── style.css       # 메인 레이아웃 및 컴포넌트 스타일링
│
├── js/
│   └── main.js         # UI 인터랙션, 스크롤 이벤트 및 API 트래킹 제어
│
└── assets/
    ├── images/         # 호두파이 제품 이미지, 배경 에셋 (.webp 권장)
    └── icons/          # 포인트 아이콘 및 소셜 로고 (.svg)
```

---

## 3. 기능별 상세 기술 구현 요구사항 (Technical Requirements)

### 3.1. 시각적 연출 및 모달(Modal) 팝업 (HTML/CSS)
* **메인 비주얼:** 세련된 레이아웃 연출을 위해 Flexbox 및 Grid 마크업을 적극 활용하여 컴포넌트를 구조화합니다.
* **디저트 라인업 상세 (모달창):** 사용자가 제품 카드를 클릭하면 상세 재료 스토리가 나오는 모달창을 구현합니다.
  * *구현 가이드:* HTML `<dialog>` 태그 또는 `div.modal` 클래스를 활용하고, CSS `opacity`와 `visibility`, `transition` 속성을 결합하여 부드러운 페이드인/아웃 애니메이션을 연출합니다.

### 3.2. 자바스크립트 인터랙션 (Vanilla JS)
* **카카오톡 채널 및 예약 아웃링크 제어:** 각 CTA 버튼(`addEventListener('click', ... )`) 클릭 시 타겟 페이지로 자연스럽게 이동시킵니다. 대량 주문 카카오톡 채널의 경우 `window.open()`을 활용해 새 창 분기를 제어합니다.
* **스크롤 애니메이션 (Scroll-Driven UX):** 사용자가 스크롤을 내릴 때 차별화 포인트 섹션 등이 자연스럽게 솟아오르는 효과를 줍니다.
  * *구현 가이드:* 성능 최적화를 위해 스크롤 이벤트 리스너 대신 브라우저 내장 API인 `IntersectionObserver`를 활용하여 뷰포트에 감지되는 순간 애니메이션 클래스(`.visible`)를 부여하도록 설계합니다.

---

## 4. 성능 최적화 및 비기능 요구사항 (Performance & Non-Functional)

### 4.1. 이미지 자원 최적화 (Web Optimization)
* **포맷 및 용량 제한:** 고화질 푸드 스타일링 이미지로 인한 최초 바이트 시간(TTFB) 및 로딩 지연을 원천 차단합니다.
  * 모든 메인 배너 및 제품 이미지는 해상도를 유지하되 `.webp` 포맷으로 인코딩합니다. (최대 용량 배너 300KB, 상품 100KB 이하)
  * HTML 이미지 태그에 `loading="lazy"` 속성을 부여하여 뷰포트 진입 전 불필요한 네트워크 다운로드를 방지합니다.

### 4.2. 크로스 브라우징 및 반응형 웹 디자인 (Responsive Web)
* **모바일 퍼스트 레이아웃:** CSS 미디어 쿼리(`@media`)를 사용하여 모바일 환경을 최우선으로 대응합니다.
  * 모바일단(최대 768px 미만)에서는 3단 배열 카드 컴포넌트가 자동으로 `flex-direction: column` 혹은 `grid-template-columns: 1fr` 구조로 떨어지도록 유연하게 설계합니다.
  * 가독성을 위해 모바일 전용 폰트 스케일 단위(`rem`, `vw`)를 혼용합니다.

---

## 5. 검색엔진 최적화 (SEO) 및 트래킹 분석 스펙

### 5.1. 시맨틱 마크업 및 메타 태그 (SEO Meta Tags)
검색 로봇이 페이지 컨텐츠를 정확히 인덱싱할 수 있도록 `<div>` 남발을 지양하고 시맨틱 태그(`<header>`, `<main>`, `<section>`, `<footer>`)를 사용합니다. `index.html` 내 `<head>` 영역에 아래 명세를 하드코딩합니다.

```html
<!-- 기본 메타 태그 -->
<title>[지역명] 수제 호두파이 맛집 | [카페이름] 답례품·선물세트 단체주문</title>
<meta name="description" content="달지 않고 고소한 프리미엄 수제 호두파이 전문점. 답례품, 명절 선물, 단체 주문 및 전국 택배 배송 지원. 당일 생산 원칙.">

<!-- 오픈 그래프 (소셜 공유용) -->
<meta property="og:type" content="website">
<meta property="og:title" content="[지역명] 수제 호두파이 맛집 | [카페이름]">
<meta property="og:description" content="달지 않고 고소한 프리미엄 수제 호두파이 전문점. 답례품/단체주문 전국 택배 배송.">
<meta property="og:image" content="assets/images/og-share-hodu.jpg">
<meta property="og:url" content="https://www.hodu-cafe.com">
```

### 5.2. 외부 분석 스크립트 인젝션 (GA4 / GTM)
* **Google Analytics 4 (GA4):** `<head>` 태그 최상단에 GA4 추적 스크립트(`gtag.js`)를 직접 삽입하고, 주요 CTA 버튼(예약하기, 단체주문 문의)에 데이터 레이어 이벤트(`dataLayer.push()`)를 바인딩하여 유저 행동 데이터(버튼 클릭 전환율)를 정밀 분석합니다.