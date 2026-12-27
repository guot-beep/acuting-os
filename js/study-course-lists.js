/* study-course-lists.js — 穴位卡還沒有結構化欄位、但學校課件自己列了的背誦清單。
 *
 * 這不是第二套穴位資料庫:只有「課件第幾頁把哪幾個代碼放在一起」,穴名、定位、歸經一律回原穴位卡讀。
 * 每一列附課件原文(quote)。scripts/validate-study-cee.js 逐列回到 curriculum/ 那一頁核對原文,
 * 並確認每個代碼都查得到穴位卡;募、背俞、下合穴另外要跟卡片的 point_categories 完全一致。
 * 兩份課件寫法不同的(四海、三焦出穴)兩份都留,畫面並列,不替學校選一個。 */
(function (root) {
  "use strict";
  const dir = "curriculum/acupoints/";
  const book = page => ({ file: dir + "AP Point Book (1).md", page });
  const wk8 = page => ({ file: dir + "Wk 8 entry exit 4 seas.md", page });
  const organ = (zh, en, mu, shu, quote) => ({ organ: [zh, en], mu, shu, quote });
  const flow = (channel, entry, exit, quote, bookExit, bookQuote) => ({ channel, entry, exit, quote, bookExit, bookQuote });

  root.AcuTingStudyCourse = {
    /* 募穴、背俞穴對應的臟腑 */
    muShu: { source: book(14), rows: [
      organ("肺", "Lung", "LU1", "BL13", "Lu 1 Lung UB 13"),
      organ("大腸", "Large Intestine", "ST25", "BL25", "St 25 L. I. UB 25"),
      organ("胃", "Stomach", "CV12", "BL21", "Ren 12 Stomach UB 21"),
      organ("脾", "Spleen", "LR13", "BL20", "Liv 13 Spleen UB 20"),
      organ("心", "Heart", "CV14", "BL15", "Ren 14 Heart UB 15"),
      organ("小腸", "Small Intestine", "CV4", "BL27", "Ren 4 S. I. UB 27"),
      organ("膀胱", "Bladder", "CV3", "BL28", "Ren 3 Bladder UB 28"),
      organ("腎", "Kidney", "GB25", "BL23", "GB 25 Kidney UB 23"),
      organ("心包", "Pericardium", "CV17", "BL14", "Ren 17 Pericardium UB 14"),
      organ("三焦", "Triple Energizer", "CV5", "BL22", "Ren 5 San Jiao UB 22"),
      organ("膽", "Gallbladder", "GB24", "BL19", "GB 24 GB UB 19"),
      organ("肝", "Liver", "LR14", "BL18", "Liv 14 Liver UB 18"),
    ] },
    lowerHe: { source: book(15), rows: [
      { code: "ST36", organ: ["胃", "Stomach"], quote: "St 36 Stomach" },
      { code: "ST37", organ: ["大腸", "Large Intestine"], quote: "St 37 Large Intestine" },
      { code: "ST39", organ: ["小腸", "Small Intestine"], quote: "St 39 Small Intestine" },
      { code: "BL39", organ: ["三焦", "Triple Energizer"], quote: "UB 39 San Jiao" },
      { code: "BL40", organ: ["膀胱", "Bladder"], quote: "UB 40 Bladder" },
      { code: "GB34", organ: ["膽", "Gallbladder"], quote: "GB 34 Gall Bladder" },
    ] },
    /* 奇經的郄穴:一般郄穴每經一個,這四個要另外記 */
    vesselXi: { source: book(15), rows: [
      { code: "KI8", vessel: ["陰蹻脈", "Yin Qiao"], quote: "K 6 Yin Qiao K 8" },
      { code: "BL59", vessel: ["陽蹻脈", "Yang Qiao"], quote: "UB 62 Yang Qiao UB 59" },
      { code: "GB35", vessel: ["陽維脈", "Yang Wei"], quote: "TB 5 Yang Wei GB 35" },
      { code: "KI9", vessel: ["陰維脈", "Yin Wei"], quote: "P 6 Yin Wei K 9" },
    ] },
    command: { rows: [
      { code: "ST36", area: ["肚腹", "Abdomen"], source: { file: dir + "Therapeutics Notes Comprehensive (1).md", page: 53 }, quote: "ST 36: Abdomen {command pt]" },
      { code: "BL40", area: ["腰背", "Lumbar"], source: { file: dir + "7 URINARY BLADDER CHANNEL OF FOOT TAI YANG.md", page: 6 }, quote: "Lumbar Command Point: All lumbar related" },
      { code: "LU7", area: ["頭項", "Head & posterior neck"], source: { file: dir + "1 LUNG CHANNEL OF HAND TAI YIN.md", page: 2 }, quote: "Command Point of Head Broken & Posterior Neck" },
      { code: "LI4", area: ["面口", "Face, nose, mouth, jaw"], source: { file: dir + "2 LARGE INTESTINE CHANNEL OF HAND YANG MING.md", page: 1 }, quote: "Command Point for Face, Nose, Mouth, Jaw" },
    ] },
    /* 第二份課件的文字層把兩欄黏成一行;2026-12-24 用 pdftotext -table 看原頁分欄:DU 15 在髓海那一欄 */
    seas: { source: wk8(7), other: book(15), rows: [
      { sea: ["氣海", "Sea of Qi"], codes: ["CV17", "ST9", "GV14", "GV15"], quote: "Sea of Qi: Ren17, ST9, DU14, DU15",
        otherCodes: ["BL10", "CV17", "ST9"], otherQuote: "UB 10 Ren 17St 9 DU 15DU 16DU 17DU 20" },
      { sea: ["血海", "Sea of Blood"], codes: ["BL11", "ST37", "ST39"], quote: "Sea of Blood: UB11, ST37, ST39",
        otherCodes: ["ST37", "ST39", "BL11"], otherQuote: "St 30 St 36 St 37 St 39 UB 11" },
      { sea: ["水穀之海", "Sea of Water and Grain"], codes: ["ST30", "ST36"], quote: "Sea of Water and Grain: ST30, ST36",
        otherCodes: ["ST30", "ST36"], otherQuote: "St 30 St 36 St 37 St 39 UB 11" },
      { sea: ["髓海", "Sea of Marrow"], codes: ["GV16", "GV20"], quote: "Sea of Marrow: DU16, DU20",
        otherCodes: ["GV15", "GV16", "GV17", "GV20"], otherQuote: "UB 10 Ren 17St 9 DU 15DU 16DU 17DU 20" },
    ] },
    entryExit: { source: wk8(5), other: book(14), rows: [
      flow("LU", "LU1", "LU7", "LU LU 1 LU 7 * (LU 11)", "LU7", "Lungs 9 7 6 1 7"),
      flow("LI", "LI4", "LI20", "LI LI 4 *(LI 1) LI 20", "LI20", "Large Intestine 4 6 7 4 20"),
      flow("ST", "ST1", "ST42", "ST ST 1 ST 42* (ST45)", "ST42", "Stomach 42 40 34 1 42"),
      flow("SP", "SP1", "SP21", "SP SP 1 SP 21", "SP21", "Spleen 3 4 8 1 21"),
      flow("HT", "HT1", "HT9", "HT HT 1 HT 9", "HT9", "Heart 7 5 6 1 9"),
      flow("SI", "SI1", "SI19", "SI SI 1 SI 19", "SI19", "Small Intestine 4 7 6 1 19"),
      flow("BL", "BL1", "BL67", "UB UB 1 UB 67", "BL67", "Bladder 64 58 63 1 67"),
      flow("KI", "KI1", "KI22", "KD KD 1 KD 22 * (KD 27)", "KI22", "Kidney 3 4 5 1 22"),
      flow("PC", "PC1", "PC8", "PC PC 1 PC 8 * (PC 9)", "PC8", "Pericardium 7 6 4 1 8"),
      flow("TE", "TE1", "TE22", "TH TH 1 TH 22 * (TH 23)", "TE23", "San Jiao 4 5 7 1 23"),
      flow("GB", "GB1", "GB41", "GB GB 1 GB 41 * (GB 44)", "GB41", "GallBladder 40 37 36 1 41"),
      flow("LR", "LR1", "LR14", "LV LV 1 LV 14", "LR14", "Liver 3 5 6 1 14"),
    ] },
    windows: { source: book(16), rows: [
      ["ST9", "St 9 Severe headache"], ["LI18", "LI 18 inability to speak"], ["TE16", "SJ 16 sudden deafness"],
      ["BL10", "UB 10 severe muscle contractions"], ["LU3", "Lu 3 extreme thirst"], ["CV22", "Ren 22 SI 16"],
      ["SI16", "SI 16 S1 17"], ["SI17", "S1 17 DU 16"], ["GV16", "DU 16 P 1"], ["PC1", "P 1 Ghost Points"],
    ].map(([code, quote]) => ({ code, quote })) },
  };
})(globalThis);
