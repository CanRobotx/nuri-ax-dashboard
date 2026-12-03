// 준비도 진단 문항과 판정 기준
// 기준이 바뀌면 이 파일만 고치면 된다 (화면 코드는 그대로)
window.AX_QUESTIONS = {
  version: 1,

  // 영역 4개
  areas: [
    { id: "sponsor", label: "경영진 후원" },
    { id: "ready", label: "현업 준비" },
    { id: "tech", label: "기술 준비" },
    { id: "skill", label: "교육·지원" }
  ],

  // 문항 12개 (영역마다 3개), 1점 전혀 아님 ~ 5점 매우 그렇다
  questions: [
    { id: "Q01", area: "sponsor", text: "경영진이 Copilot 도입 목적과 기대 효과를 직원에게 직접 설명했다.", scale: 5 },
    { id: "Q02", area: "sponsor", text: "도입 성과를 점검할 책임자와 점검 주기가 정해져 있다.", scale: 5 },
    { id: "Q03", area: "sponsor", text: "라이선스 갱신과 교육에 쓸 예산이 확보되어 있다.", scale: 5 },

    { id: "Q04", area: "ready", text: "부서마다 Copilot으로 먼저 개선할 대표 업무가 정해져 있다.", scale: 5 },
    { id: "Q05", area: "ready", text: "부서별로 활용을 이끌 현업 담당자(챔피언)가 있다.", scale: 5 },
    { id: "Q06", area: "ready", text: "Copilot에 써도 되는 자료와 쓰면 안 되는 자료의 기준을 직원이 알고 있다.", scale: 5 },

    { id: "Q07", area: "tech", text: "SharePoint와 OneDrive 문서의 공유 권한이 정리되어 있다.", scale: 5 },
    { id: "Q08", area: "tech", text: "중요한 문서에 민감도 레이블 같은 보호 설정이 적용되어 있다.", scale: 5 },
    { id: "Q09", area: "tech", text: "직원 PC에서 Microsoft 365 앱 최신 버전과 Teams, Edge를 쓸 수 있다.", scale: 5 },

    { id: "Q10", area: "skill", text: "기본 사용법과 프롬프트 작성법을 배울 교육 과정이 있다.", scale: 5 },
    { id: "Q11", area: "skill", text: "막힐 때 질문하고 사례를 나눌 공간(예: Teams 채널)이 있다.", scale: 5 },
    { id: "Q12", area: "skill", text: "사용 현황과 어려움을 정기적으로 모아 교육·지원에 반영한다.", scale: 5 }
  ],

  // 영역 평균으로 판정 (위에서부터 먼저 맞는 것)
  bands: [
    { min: 4.0, label: "준비됨", tone: "good" },
    { min: 3.0, label: "보완 필요", tone: "warn" },
    { min: 0, label: "먼저 해결", tone: "bad" }
  ]
};
