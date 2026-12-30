// Data Room Configuration
window.DATAROOM_CONFIG = {
  // Primary email notification endpoint (FormSubmit masked token -> user inbox)
  notifyEndpoint: "https://formsubmit.co/ajax/ab72a6253b20ac1556c50bcc3852763b",

  // Optional secondary webhook (e.g., Google Apps Script Web App URL for Google Sheets auto-logging)
  customWebhookUrl: "",

  ndaVersion: "NCNDA-EB5-LA-2027V3",
  disclosingParty: "本资料提供方及其指定顾问机构（以下简称“披露方”）",
  projectTitle: "美国 EB-5 投资移民与南加州精选住宅项目分析（2027 新政修订版 · 21 页）",
  totalSlides: 21,
  files: {
    pdf: {
      binUrl: "data/briefing_pdf.bin",
      filename: "EB5_LA_Three_Projects_Investor_Deck.pdf",
      mime: "application/pdf",
      sizeLabel: "2.1 MB"
    },
    pptx: {
      binUrl: "data/briefing_pptx.bin",
      filename: "EB5_LA_Three_Projects_Investor_Deck.pptx",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      sizeLabel: "1.65 MB"
    }
  }
};
