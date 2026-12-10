/**
 * Struktur Data Rekomendasi Komponen & Blok Pembuatan Alat Elektronika/Elektro
 * Dipisahkan dari lapisan UI agar mudah diperbarui dan diuji.
 */

export type DeviceBlueprintId =
  | 'sensor-monitoring'
  | 'relay-actuator'
  | 'power-supply'
  | 'signal-filter';

export interface ComponentBlockItem {
  blockName: string;
  recommendedParts: string;
  purpose: string;
}

export interface DeviceBuildBlueprint {
  id: DeviceBlueprintId;
  title: string;
  subtitle: string;
  typicalSupply: string;
  blocks: ComponentBlockItem[];
  practicalNotes: string[];
}

export const DEVICE_BUILD_BLUEPRINTS: DeviceBuildBlueprint[] = [
  {
    id: 'sensor-monitoring',
    title: 'Alat Monitoring Sensor',
    subtitle: 'Pembacaan parameter suhu, arus, tegangan, atau kelembapan berbasis mikrokontroler.',
    typicalSupply: '5 V DC / 3,3 V DC (Adaptor atau step-down buck)',
    blocks: [
      {
        blockName: 'Catu Daya & Regulator',
        recommendedParts: 'Adaptor 9–12 V DC, Buck LM2596 / LDO AMS1117-3.3 atau 7805',
        purpose: 'Menurunkan dan menstabilkan tegangan suplai agar bebas riak saat pembacaan ADC.',
      },
      {
        blockName: 'Kapasitor Decoupling & Elektrolit',
        recommendedParts: '100 nF keramik (dekat VCC-GND IC) + 100–470 µF elektrolit di rel daya',
        purpose: 'Meredam noise switching frekuensi tinggi dan menahan lonjakan arus sesaat.',
      },
      {
        blockName: 'Resistor Pull-Up / Pull-Down & Pembagi',
        recommendedParts: '4,7 kΩ (I2C/OneWire pull-up), 10 kΩ (pull-down tombol), resistor presisi 1%',
        purpose: 'Menetapkan level logika stabil dan menyesuaikan rentang tegangan sensor ke ADC.',
      },
      {
        blockName: 'Unit Pemroses (Mikrokontroler)',
        recommendedParts: 'ESP32 / Arduino Nano / STM32 sesuai kebutuhan ADC dan konektivitas',
        purpose: 'Mengakuisisi data sensor, mengolah kalibrasi, dan mengirim data ke layar/serial.',
      },
      {
        blockName: 'Antarmuka Input / Output',
        recommendedParts: 'Sensor (NTC/DHT/ACS712/ZMPT101B), OLED I2C 0,96", terminal blok sekrup',
        purpose: 'Menghubungkan besaran fisis ke rangkaian serta menampilkan pembacaan lapangan.',
      },
      {
        blockName: 'Proteksi Dasar',
        recommendedParts: 'Dioda Schottky (anti-terbalik polaritas), TVS/Zener 3,3 V–5,1 V pada input analog',
        purpose: 'Melindungi pin ADC mikrokontroler dari lonjakan tegangan lebih atau salah polaritas.',
      },
      {
        blockName: 'Perakitan & Pengujian',
        recommendedParts: 'Multimeter digital, breadboard/PCB matriks, solder 40 W, kabel jumper berkualitas',
        purpose: 'Verifikasi tegangan rel suplai sebelum memasang mikrokontroler dan kalibrasi bacaan.',
      },
    ],
    practicalNotes: [
      'Cek kesesuaian level tegangan logika (3,3 V pada ESP32/STM32 vs 5 V pada Arduino Uno) — gunakan voltage divider atau logic level shifter bila berbeda.',
      'Pastikan jalur Common Ground (GND) tersambung mantap antara catu daya, modul sensor, dan mikrokontroler.',
      'Lakukan derating komponen: pilih kapasitor dengan rating tegangan minimal 2× tegangan rel kerja (mis. 16 V untuk rel 5 V).',
      'Jika mengukur tegangan atau arus AC jala-jala, wajib memakai modul sensor berisolasi (CT/trafo instrumen) dan isolasi fisik area tegangan tinggi.',
    ],
  },
  {
    id: 'relay-actuator',
    title: 'Kontrol Beban / Relay & Aktuator',
    subtitle: 'Pengendali pompa, lampu, solenoid, atau motor DC/AC dari sinyal kontrol berdaya rendah.',
    typicalSupply: '5 V / 12 V / 24 V DC untuk koil & kontrol + jalur beban terpisah',
    blocks: [
      {
        blockName: 'Catu Daya Terpisah / Regulator',
        recommendedParts: 'SMPS 12 V / 24 V DC + regulator 5 V terpisah untuk bagian kontrol logika',
        purpose: 'Mencegah reset mikrokontroler akibat arus tarikan koil relay atau motor.',
      },
      {
        blockName: 'Driver & Isolasi Sinyal',
        recommendedParts: 'Optocoupler (PC817), transistor NPN (2N2222/TIP122), atau MOSFET logic-level (IRLZ44N)',
        purpose: 'Menguatkan arus pin MCU dan mengisolasi sisi kontrol dari gangguan beban.',
      },
      {
        blockName: 'Resistor Gate/Basis & Pull-Down',
        recommendedParts: '220 Ω–1 kΩ (seri basis/gate), 10 kΩ (pull-down gate/basis ke GND)',
        purpose: 'Membatasi arus dorong pin MCU dan mencegah beban aktif tak sengaja saat booting.',
      },
      {
        blockName: 'Proteksi Induktif & Arus Lebih',
        recommendedParts: 'Dioda flyback 1N4007 (paralel koil/beban DC), snubber RC / MOV untuk beban AC, sekering',
        purpose: 'Menyerap lonjakan tegangan balik (back-EMF) saat koil relay atau solenoid dimatikan.',
      },
      {
        blockName: 'Kapasitor Penyaring',
        recommendedParts: '470–1000 µF elektrolit di dekat suplai driver + 100 nF keramik di VCC MCU',
        purpose: 'Menjaga kestabilan tegangan ketika aktuator mulai menyala (inrush current).',
      },
      {
        blockName: 'Antarmuka Output & Indikator',
        recommendedParts: 'Terminal blok 10–30 A, LED indikator + resistor 470 Ω–1 kΩ, sakelar manual/E-stop',
        purpose: 'Koneksi kabel daya yang aman dan pemantauan status kerja aktuator secara visual.',
      },
      {
        blockName: 'Perakitan & Pengujian',
        recommendedParts: 'Multimeter, tang skun/ferrule kabel, selongsong bakar (heatshrink), beban uji lampu/resistor',
        purpose: 'Menguji kerja driver tanpa beban tegangan tinggi terlebih dahulu sebelum ke beban AC nyata.',
      },
    ],
    practicalNotes: [
      'Wajib pasang dioda flyback terbalik (katoda ke VCC, anoda ke kolektor/drain) paralel dengan koil relay atau solenoid DC.',
      'Untuk beban AC 220 V: pisahkan jalur PCB/kabel tegangan tinggi dari sisi logika, pasang sekering di jalur fasa, dan gunakan kotak isolator tertutup.',
      'Perhatikan Common Ground antara driver transistor/MOSFET dengan MCU (kecuali saat memakai modul optocoupler dengan catu daya koil terpisah total).',
      'Pilih rating arus kontak relay atau MOSFET minimal 1,5–2× arus kerja kontinu beban (derating untuk beban induktif/motor).',
    ],
  },
  {
    id: 'power-supply',
    title: 'Catu Daya / Power Supply DC',
    subtitle: 'Penyearah dan regulator tegangan DC teregulasi dari sumber AC atau baterai.',
    typicalSupply: 'Input AC 220 V → Trafo Step-Down 12–18 V AC → Output DC teregulasi',
    blocks: [
      {
        blockName: 'Transformator & Proteksi Primer',
        recommendedParts: 'Trafo step-down (mis. 220 V ke 12 V/15 V AC), sekering slow-blow, sakelar daya & varistor',
        purpose: 'Menurunkan tegangan jala-jala AC dengan isolasi galvanik sekaligus proteksi hubung singkat.',
      },
      {
        blockName: 'Penyearah (Rectifier)',
        recommendedParts: 'Bridge diode (mis. 1N5408 / KBP / KBPC sesuai arus beban)',
        purpose: 'Mengubah tegangan AC sekunder menjadi tegangan DC berdenyut (full-wave).',
      },
      {
        blockName: 'Kapasitor Filter Utama & Decoupling',
        recommendedParts: 'Elektrolit 2200–4700 µF (min. 25–35 V untuk trafo 12 V) + 100 nF keramik',
        purpose: 'Meratakan riak (ripple) hasil penyearahan dan memperbaiki respons transien regulator.',
      },
      {
        blockName: 'Regulator Tegangan & Pendingin',
        recommendedParts: 'Regulator linear (LM7805/LM317 + heatsink) atau modul Buck DC-DC (XL4015/LM2596)',
        purpose: 'Menjaga tegangan keluaran konstan meski tegangan masukan atau arus beban berubah.',
      },
      {
        blockName: 'Resistor Umpan Balik & Bleeder',
        recommendedParts: 'Resistor divider (LM317/Buck adj), resistor bleeder 2,2 kΩ–4,7 kΩ + LED indikator',
        purpose: 'Mengatur tegangan keluaran variabel dan mengosongkan muatan kapasitor saat daya dimatikan.',
      },
      {
        blockName: 'Antarmuka Output & Proteksi',
        recommendedParts: 'Binding post / terminal sekrup, dioda proteksi balik pada IC regulator (1N4007)',
        purpose: 'Mencegah arus balik dari kapasitor keluaran merusak IC regulator saat input terputus.',
      },
      {
        blockName: 'Perakitan & Pengujian',
        recommendedParts: 'Multimeter True-RMS, beban dummy resistor daya, termometer/IR gun cek suhu heatsink',
        purpose: 'Mengukur tegangan tanpa beban, tegangan saat berbeban penuh, riak AC, serta kenaikan suhu.',
      },
    ],
    practicalNotes: [
      'Ingat tegangan puncak DC setelah bridge diode adalah V_rms × √2 − 1,4 V (trafo 12 V AC menghasilkan ~15,5 V DC tanpa beban); lakukan derating tegangan kapasitor minimal 25–35 V.',
      'Hitung disipasi panas regulator linear: P_disipasi = (V_in − V_out) × I_beban; gunakan heatsink yang memadai atau beralih ke buck converter bila selisih tegangan besar.',
      'Area primer AC 220 V harus terisolasi sempurna dengan sekering, jarak aman antar konduktor, dan penutup non-konduktif.',
      'Pasang resistor bleeder agar kapasitor filter besar tidak menyimpan tegangan sisa berbahaya setelah sakelar dimatikan.',
    ],
  },
  {
    id: 'signal-filter',
    title: 'Pengkondisi Sinyal & Filter Pasif',
    subtitle: 'Pembatas noise frekuensi tinggi, penahan DC, dan penyesuai amplitudo sinyal analog.',
    typicalSupply: '±5 V / ±12 V DC simetris atau 5 V single-supply untuk Op-Amp buffer',
    blocks: [
      {
        blockName: 'Jaringan Filter Pasif RC / RL',
        recommendedParts: 'Resistor metal film 1% + kapasitor film/C0G-NP0 (hindari keramik Y5V/Z5U untuk sinyal presisi)',
        purpose: 'Menentukan frekuensi cutoff fc agar noise di luar pita frekuensi kerja dapat diredam.',
      },
      {
        blockName: 'Penyangga & Penguat (Buffer / Op-Amp)',
        recommendedParts: 'Op-Amp rail-to-rail (MCP6002 / LM358 / TL072 sesuai tegangan & lebar pita)',
        purpose: 'Mencegah pembebanan (loading effect) tahap berikutnya menggeser titik frekuensi cutoff filter.',
      },
      {
        blockName: 'Resistor Bias & Pembagi Tegangan',
        recommendedParts: 'Pasangan resistor 10 kΩ–100 kΩ 1% (untuk virtual ground / pembagi skala ADC)',
        purpose: 'Menggeser offset sinyal AC ke titik tengah rel suplai agar dapat dibaca sistem single-supply.',
      },
      {
        blockName: 'Catu Daya Rendah Riak & Decoupling',
        recommendedParts: 'Regulator linear LDO + 100 nF keramik + 10 µF tantalum/elektrolit di setiap pin daya Op-Amp',
        purpose: 'Menekan noise rel suplai yang dapat bocor langsung ke sinyal analog beramplitudo kecil.',
      },
      {
        blockName: 'Proteksi & Penjepit Input (Clamping)',
        recommendedParts: 'Resistor seri 1 kΩ + dioda Schottky (BAT54S) ke rel VCC/GND',
        purpose: 'Membatasi amplitudo sinyal lebih agar tidak melebihi batas tegangan input Op-Amp/ADC.',
      },
      {
        blockName: 'Antarmuka Konektor Sinyal',
        recommendedParts: 'Konektor BNC / SMA / header terpelindung + kabel shielded (koaksial/twisted pair)',
        purpose: 'Mengurangi kopling interferensi elektromagnetik (EMI) dari lingkungan sekitar.',
      },
      {
        blockName: 'Perakitan & Pengujian',
        recommendedParts: 'Function generator, osiloskop 2-kanal (ukur rasio V_out/V_in pada fc ≈ 0,707), multimeter',
        purpose: 'Memverifikasi frekuensi cutoff aktual (-3 dB) dan kemiringan redaman rangkaian.',
      },
    ],
    practicalNotes: [
      'Gunakan kapasitor stabil (Film Polypropylene/Polyester atau keramik NP0/C0G) agar nilai kapasitansi tidak bergeser akibat suhu atau tegangan DC bias.',
      'Pastikan impedansi beban (R_beban) minimal 10× lebih besar dari R filter, atau tambahkan Op-Amp voltage follower agar fc tidak bergeser.',
      'Gunakan teknik star ground / common ground yang bersih antara sumber sinyal, ground referensi filter, dan ground catu daya.',
      'Periksa batas level tegangan keluaran agar tetap berada di dalam rentang kerja input tahap penerima (mis. 0–3,3 V untuk ADC MCU).',
    ],
  },
];
