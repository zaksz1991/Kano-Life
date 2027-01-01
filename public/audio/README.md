# Kano Run: Human Hausa Voice & Street Audio Assets

Place **human-recorded** or **licensed natural neural** Hausa voice clips in these directories.
No robotic browser TTS placeholders are bundled. When a recording file is not yet present,
Kano Run plays cleanly with timed Hausa/English subtitles and reports missing files gracefully.

## Technical Spec
- Format: Compressed `.mp3` (preferred for Android compatibility) or `.ogg`
- Sample rate: `44.1 kHz` or `48 kHz`, mono for voices, stereo for ambience
- Bitrate: `64–96 kbps` mono (voices), `96–128 kbps` stereo (ambience loops)
- Loudness: Normalized to **-16 LUFS**, peak `-1.0 dBTP`, light high-pass at 80 Hz

## Expected Voice Files

### `voices/driver/`
- `drv_sannu_ina_za_ka.mp3` — "Sannu! Ina za ka?"
- `drv_shiga_mu_tafi.mp3` — "To, shiga mu tafi."
- `drv_na_ji_na_gode.mp3` — "To, na ji. Na gode!"
- `drv_neman_abinci.mp3` — "Mu je neman na abinci!"
- `drv_dari_biyar.mp3` — "Naira dari biyar."
- `drv_sai_anjima.mp3` — "Barka da zuwa, sai anjima!"
- `nar_kano_run_intro.mp3` — "Kano Run! The Hustle of Life!"

### `voices/passengers/`
- `pax_sabon_gari.mp3` — "Zan je Sabon Gari."
- `pax_nawa_kasuwa.mp3` — "Nawa ne kudin zuwa kasuwa?"
- `pax_dan_allah_rage.mp3` — "Dan Allah, ka rage."
- `pax_akwai_tsaya.mp3` — "Akwai! Na gode da tuki mai dadi."

### `voices/pedestrians/`
- `ped_yi_hankali.mp3` — "Dan Allah, ka yi a hankali!"
- `ped_barka_asuba.mp3` — "Barka da asuba, abokina!"

### `voices/market/`
- `mkt_tsaya_mana.mp3` — "Mai keke, ka tsaya mana!"
- `mkt_kayan_miya.mp3` — "Zan kai kayan miya Kasuwar Kurmi."

### `voices/mechanic/`
- `mec_gyara_keke.mp3` — "Sannu abokina, menene matsalar keken?"
- `mec_komai_lafiya.mp3` — "To, na gama gyara — injin yana aiki lafiya!"

### `ambience/`
- `market_kano_loop.mp3`
- `street_morning_loop.mp3`
- `workshop_tools_loop.mp3`

### `vehicles/`
- `keke_idle.mp3`
- `keke_start.mp3`
- `footsteps_dust.mp3`
