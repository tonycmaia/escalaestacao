/* Configuração da área: Escala Estação */
const ESCALA_CONFIG = {
  area: "estacao",
  title: "Escala Esta\u00e7\u00e3o",
  publicUrl: "https://escalaestacao.pages.dev/",
  storageKey: "escala:estacao:v2",
  migrateFromOldKey: true,
  baseDate: "2024-01-27",
  cycleDays: 28,
  tipologias: [{value:"1",label:"1"}, {value:"2",label:"2"}, {value:"3",label:"3"}, {value:"4",label:"4"}, {value:"5",label:"5"}, {value:"Adv",label:"Adv"}],
  equipe: true,
  simbolo: "simbolo-metro.svg",
  simboloAlt: "Símbolo do Metrô",
  /* Postos de trabalho são cadastrados pelo usuário (nome da estação dele). */
  patterns: { "1":"FFTTTFFTTTFFTTTFFTTTFFTTTFTT", "2":"TTFTTTFFTTTFFTTTFFTTTFFTTTFF", "3":"TTTFFTTFFTTTFFTTTFFTTTFFTTTF", "4":"FTTFFTTTFFTTTFFTTTFFTTTFFTTT", "5":"TFFTTFTTTFFTTTFFTTTFFTTTFFTT", "Adv":"FFTTTTFFTTFFTTFFTTTTFFTTTFTT" }
};
if (typeof window !== "undefined") window.ESCALA_CONFIG = ESCALA_CONFIG;
if (typeof module !== "undefined" && module.exports) module.exports = ESCALA_CONFIG;
