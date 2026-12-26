import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import React from "react";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { APP_NAME, ORG_NAME } from "@/lib/brand";
import { registerMontserrat } from "@/lib/pdf/fonts";

const ASSET_DIR = path.join(process.cwd(), "public", "fishka");

registerMontserrat();
// Namunadagi "Hujjat kodi" Carlito'da (Calibri bilan bir xil ölçamli, OFL litsenziyali).
Font.register({ family: "Carlito", src: path.join(ASSET_DIR, "Carlito-Regular.ttf") });

// Tashkilot blankasi: şu ikki rasm public/fishka'ga qöyilsa, varaqqa çiqadi (logo 188x145 pt, manzil 213x118 pt).
// Logo bölmasa, örniga tashkilot nomi yoziladi.
const letterhead = (file: string) => {
  const p = path.join(ASSET_DIR, file);
  return existsSync(p) ? p : null;
};
const LOGO = letterhead("letterhead-logo.png");
const ADDRESS = letterhead("letterhead-address.png");

/**
 * "Fishka" (rezolyutsiya varağı): "Rezolyutsiya_2026-yil_26-oktabr_kun_621-son.pdf"ning birinçi
 * sahifasini aynan takrorlaydi. Ölçamlar namunadan PDF nuqtalarida olingan (A4, 595.3 x 841.9).
 * Namunadagi qizil "JVX…" suv belgisi ataylab yöq: u boşqa tizimning foydalanuvçi kodi edi.
 */
export type FishkaData = {
  /** "RC83371751" */
  code: string;
  /** Tartib raqami: 760, 761, ... */
  number: number;
  /** "2026-yil 26-oktabr" */
  date: string;
  /**
   * "G.A.Aliyev" kabi, lavozimi yuqoriroq bölgan yuqorida. Asosiy ijroçi (`main`) qalin va
   * tagiga çizilgan, qayerda turmasin.
   */
  addressees: { name: string; main: boolean }[];
  /** "Ўрнатилган тартибда ишлаш учун." */
  text: string;
  /** "2026-yil 9-noyabr"; muddat yöq bölsa null va qator çiqmaydi. */
  deadline: string | null;
  /** "Z.A.Valiyev" */
  signerName: string;
  /** "Ижро этувчи директор" */
  signerTitle: string;
  /** QR rasm (data URL, PNG). */
  qrDataUrl: string;
};

const RED = "#FF0000";
const SERIF = "Times New Roman";
// Namunada qatorlar orasi 14.9pt (12pt şrift).
const LINE = 14.9 / 12;

const s = StyleSheet.create({
  page: { position: "relative", backgroundColor: "#FFFFFF" },
  code: { position: "absolute", left: 45.5, top: 15.6, fontFamily: "Carlito", fontSize: 14, lineHeight: 1 },
  logo: { position: "absolute", left: 28.4, top: 33.9, width: 188.2, height: 145.5 },
  address: { position: "absolute", left: 321.6, top: 60.9, width: 213.0, height: 118.5 },
  orgName: { position: "absolute", left: 45.5, top: 60.9, width: 230, fontFamily: SERIF, fontSize: 14, fontWeight: 700, lineHeight: 1.25 },
  // Markaz x=290.5 (namunadagi markazlaştirilgan blok), çap çeti x=63.2 (raqam va sana).
  body: { position: "absolute", left: 63.2, top: 246.6, width: 454.6 },
  line: { fontFamily: SERIF, fontSize: 12, lineHeight: LINE, textAlign: "center", color: "#000000" },
  main: { fontWeight: 700, textDecoration: "underline" },
  deadline: { color: RED, fontWeight: 700 },
  sign: { flexDirection: "row", justifyContent: "space-between", width: 338.5, marginTop: 14.0 },
  // Imzo blokida qatorlar orasi kengroq: 16.4pt.
  signText: { fontFamily: SERIF, fontSize: 12, lineHeight: 16.4 / 12, color: "#000000" },
  bold: { fontWeight: 700 },
  qr: { width: 60, height: 60, marginLeft: -2.7, marginTop: -2.1 },
});

function FishkaDoc(d: FishkaData) {
  return (
    <Document title={`Rezolyutsiya ${d.number}`} author={APP_NAME}>
      <Page size="A4" style={s.page}>
        <Text style={s.code}>Hujjat kodi: {d.code}</Text>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, HTML emas */}
        {LOGO ? <Image style={s.logo} src={LOGO} /> : <Text style={s.orgName}>{ORG_NAME}</Text>}
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, HTML emas */}
        {ADDRESS && <Image style={s.address} src={ADDRESS} />}

        <View style={s.body}>
          {d.addressees.map((a, i) => (
            <Text key={i} style={a.main ? [s.line, s.main] : s.line}>
              {a.name}
            </Text>
          ))}
          <Text style={[s.line, { marginTop: 15.3 }]}>{d.text}</Text>
          {d.deadline && (
            <Text style={[s.line, s.deadline]}>
              Муддат:{"  "}
              <Text style={{ textDecoration: "underline" }}>{d.deadline}</Text>
            </Text>
          )}

          <View style={s.sign}>
            <View>
              <Text style={[s.signText, s.bold]}>№{d.number}</Text>
              <Text style={s.signText}>{d.date}</Text>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, HTML emas */}
              <Image style={s.qr} src={d.qrDataUrl} />
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[s.signText, s.bold]}>{d.signerName}</Text>
              <Text style={s.signText}>{d.signerTitle}</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export function renderFishkaPage(d: FishkaData): Promise<Buffer> {
  return renderToBuffer(<FishkaDoc {...d} />);
}
