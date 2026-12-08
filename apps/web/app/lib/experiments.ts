export type Experiment = {
  slug: string;
  number: string;
  status: string;
  title: string;
  english: string;
  tagline: string;
  origin: string;
  serviceUrl: string;
  features: { title: string; description: string }[];
  stack: string[];
};

export const experiments: Experiment[] = [
  {
    slug: "poo-diary",
    number: "01",
    status: "LIVE · 기록하며 개선 중",
    title: "푸다이어리",
    english: "Poo Diary",
    tagline:
      "매일의 배변과 생활 습관을 기록하고, 나만의 장 건강 패턴을 발견하는 건강 다이어리",
    origin:
      "배변 기록과 식습관, 수면 데이터를 연결해 보면 내 몸의 재미있는 패턴을 찾을 수 있지 않을까? 작은 질문에서 시작해 일상의 몸 상태를 부담 없이 축적하고 돌아볼 수 있는 도구를 만들었습니다.",
    serviceUrl: "https://poo-diary.mercury-lab.uk/",
    features: [
      {
        title: "브리스톨 대변 척도 기반 기록",
        description:
          "1형부터 7형까지 상태를 선택하고 통증, 색상, 식사 메뉴, 수면, 과식과 생리 여부를 함께 기록합니다.",
      },
      {
        title: "생활 데이터의 입체적 연결",
        description:
          "한 번의 기록을 독립된 사건으로 보지 않고 음식과 수면 등 주변 생활 습관과 연결해 살펴봅니다.",
      },
      {
        title: "상관관계 통계 분석",
        description:
          "표본이 충분히 쌓이면 음식별 통증 비율, 생리 일차별 배변 상태와 평균 배변 주기 같은 개인 패턴을 추출합니다.",
      },
      {
        title: "Mercury 통합 계정",
        description:
          "기존 디바이스 기반 기록을 Mercury 계정에 안전하게 연결해 기기를 변경해도 기록을 이어서 사용할 수 있습니다.",
      },
    ],
    stack: [
      "Next.js",
      "React",
      "Keycloak",
      "OIDC · PKCE",
      "TanStack Query",
      "NestJS",
      "PostgreSQL",
    ],
  },
  {
    slug: "household-budget",
    number: "02",
    status: "BUILDING · 핵심 엔진 완성",
    title: "씀씀이표",
    english: "Mercury Lab Household Budget",
    tagline:
      "가족 공동 관리부터 카드 결제일 현금 흐름, 식재료 유통기한까지 다루는 가계부",
    origin:
      "신용카드 결제일 때문에 가계부 잔액과 실제 통장 잔액이 따로 노는 불편에서 시작했습니다. 결제일 이월과 예상 잔액까지 현실의 현금 흐름에 가깝게 계산하는 정산 엔진을 직접 만들었습니다.",
    serviceUrl: "https://household-budget.mercury-lab.uk/",
    features: [
      {
        title: "가계 단위 워크스페이스",
        description:
          "초대 코드로 가족 공간을 공유하고 OWNER, MEMBER, VIEWER 권한을 구분해 공동 자금을 관리합니다.",
      },
      {
        title: "실체적 현금 흐름 정산",
        description:
          "현금과 체크카드는 즉시 차감하고 신용카드는 공휴일 이월을 반영한 결제일 기준 예상 잔액으로 계산합니다.",
      },
      {
        title: "식재료와 유통기한 데이터화",
        description:
          "지출에 포함된 식재료를 독립 데이터로 관리하고 Discord D-1, D-3 알림과 냉장고 재고 관리 확장을 준비합니다.",
      },
      {
        title: "Mercury 통합 로그인",
        description:
          "Mercury Lab의 중앙 계정으로 로그인하며 기존 가계, 워크스페이스, 거래 내역과 역할 권한을 그대로 연결합니다.",
      },
    ],
    stack: [
      "Next.js",
      "React",
      "Keycloak",
      "OIDC · PKCE",
      "NestJS",
      "TypeORM",
      "PostgreSQL",
      "Discord Webhook",
    ],
  },
];

export function findExperiment(slug: string) {
  return experiments.find((experiment) => experiment.slug === slug);
}
