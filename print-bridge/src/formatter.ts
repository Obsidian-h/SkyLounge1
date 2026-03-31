import { printer as ThermalPrinter } from "node-thermal-printer";

interface MutfakFisData {
  masaNo: number;
  garsonAd: string;
  kalemler: { ad: string; adet: number; not?: string }[];
  tarih: string;
}

interface AdisyonFisData {
  masaNo: number;
  kalemler: {
    ad: string;
    adet: number;
    birimFiyat: number;
    toplam: number;
  }[];
  araToplam: number;
  odemeTip: string;
  tarih: string;
}

export function mutfakFisi(
  p: InstanceType<typeof ThermalPrinter>,
  data: MutfakFisData
) {
  p.alignCenter();
  p.bold(true);
  p.setTextSize(1, 1);
  p.println("*** MUTFAK ***");
  p.bold(false);
  p.setTextNormal();
  p.drawLine();

  p.alignLeft();
  p.println(`Masa: ${data.masaNo}`);
  p.println(`Garson: ${data.garsonAd}`);
  p.println(`Saat: ${new Date(data.tarih).toLocaleTimeString("tr-TR")}`);
  p.drawLine();

  p.bold(true);
  for (const kalem of data.kalemler) {
    p.println(`${kalem.adet}x ${kalem.ad}`);
    if (kalem.not) {
      p.bold(false);
      p.println(`   >> ${kalem.not}`);
      p.bold(true);
    }
  }

  p.bold(false);
  p.drawLine();
  p.alignCenter();
  p.println(new Date(data.tarih).toLocaleString("tr-TR"));
  p.cut();
}

export function adisyonFisi(
  p: InstanceType<typeof ThermalPrinter>,
  data: AdisyonFisData
) {
  p.alignCenter();
  p.bold(true);
  p.setTextSize(1, 1);
  p.println("SKY LOUNGE");
  p.bold(false);
  p.setTextNormal();
  p.println("Adisyon Fisi");
  p.drawLine();

  p.alignLeft();
  p.println(`Masa: ${data.masaNo}`);
  p.println(`Tarih: ${new Date(data.tarih).toLocaleString("tr-TR")}`);
  p.drawLine();

  // Başlık
  p.tableCustom([
    { text: "Urun", align: "LEFT", width: 0.5 },
    { text: "Adet", align: "CENTER", width: 0.15 },
    { text: "Fiyat", align: "RIGHT", width: 0.15 },
    { text: "Toplam", align: "RIGHT", width: 0.2 },
  ]);
  p.drawLine();

  for (const kalem of data.kalemler) {
    p.tableCustom([
      { text: kalem.ad, align: "LEFT", width: 0.5 },
      { text: String(kalem.adet), align: "CENTER", width: 0.15 },
      { text: kalem.birimFiyat.toFixed(2), align: "RIGHT", width: 0.15 },
      { text: kalem.toplam.toFixed(2), align: "RIGHT", width: 0.2 },
    ]);
  }

  p.drawLine();
  p.bold(true);
  p.alignRight();
  p.println(`TOPLAM: ${data.araToplam.toFixed(2)} TL`);
  p.bold(false);
  p.alignLeft();
  p.println(`Odeme: ${data.odemeTip}`);
  p.drawLine();

  p.alignCenter();
  p.println("Bizi tercih ettiginiz icin");
  p.println("tesekkur ederiz!");
  p.println("");
  p.cut();
}
