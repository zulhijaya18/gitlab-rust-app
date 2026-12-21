# glab-rust

Klien GitLab desktop yang ringan. Dibuat dengan Tauri (Rust) dan React + Vite.

Status: **kerangka awal**. Struktur dan command dasar sudah ada, belum diuji ke GitLab asli.

Desain UI: https://claude.ai/artifact/79dkMiqPPbZ9h72aiaQdKo

---

## Tujuan

- Memakai GitLab sehari-hari tanpa tab browser yang boros RAM.
- Target RAM: di bawah 150 MB untuk seluruh proses aplikasi.
- Token tersimpan di keychain sistem. Keychain adalah penyimpanan rahasia bawaan OS.
- Hanya memuat project yang di-pin.
- GitLab di browser hanya dibuka saat diminta.

Angka "62 MB" di mockup hanya contoh. Ukur RAM asli setelah aplikasi jadi.

## Fitur versi 0.1

| Layar | Isi |
|---|---|
| Login | GitLab URL dan Personal Access Token. Mendukung gitlab.com dan self-hosted. |
| Merge requests | Daftar MR (assigned, review requested, created), panel ringkasan, status pipeline. |
| MR review | Diff per file, thread komentar, merge checks, daftar job. Approve dan request changes. |
| Pipelines | Daftar pipeline, log job, retry job. |
| Issues | Daftar issue, label, due date, detail, checklist. Tambah komentar dan close issue. |

Fitur lain, seperti To-dos, belum masuk rencana.

## Tech stack

- **Tauri 2.** Framework aplikasi desktop. Backend Rust, UI memakai webview bawaan sistem.
- **Rust.** Semua request ke GitLab dan akses keychain.
- **React + Vite + TypeScript.** Hanya untuk tampilan.
- **TanStack Query.** Mengatur cache dan polling data di sisi React.

Crate Rust yang direncanakan:

| Crate | Fungsi |
|---|---|
| `reqwest` | HTTP client untuk GitLab API |
| `serde`, `serde_json` | Mengubah JSON menjadi struct Rust |
| `tokio` | Runtime async |
| `keyring` | Menyimpan token di keychain sistem |
| `sysinfo` | Membaca RAM proses sendiri untuk widget Memory |
| `rusqlite` (opsional) | Cache lokal di SQLite |

Plugin Tauri: `tauri-plugin-opener` untuk membuka link di browser. Cek nama plugin di dokumentasi Tauri versi yang kamu pakai.

## Struktur proyek

```text
./
├─ README.md
├─ package.json
├─ index.html
├─ vite.config.ts
├─ tsconfig.json
│
├─ src/                          # React (hanya UI)
│  ├─ main.tsx
│  ├─ app/
│  │  ├─ App.tsx                 # layout: sidebar + konten
│  │  ├─ routes.tsx              # rute antar layar
│  │  └─ providers.tsx           # QueryClient, tema
│  ├─ api/
│  │  ├─ invoke.ts               # pembungkus tipis untuk invoke()
│  │  ├─ types.ts                # tipe data (cermin struct Rust)
│  │  └─ queries.ts              # hook TanStack Query
│  ├─ features/
│  │  ├─ auth/
│  │  │  └─ LoginScreen.tsx
│  │  ├─ merge-requests/
│  │  │  ├─ MrListScreen.tsx
│  │  │  ├─ MrPreviewPanel.tsx
│  │  │  ├─ MrReviewScreen.tsx
│  │  │  ├─ DiffFile.tsx         # render diff per file, lazy
│  │  │  └─ ThreadCard.tsx
│  │  ├─ pipelines/
│  │  │  ├─ PipelineListScreen.tsx
│  │  │  └─ JobLogPanel.tsx
│  │  └─ issues/
│  │     ├─ IssueListScreen.tsx
│  │     └─ IssueDetailPanel.tsx
│  ├─ components/
│  │  ├─ Sidebar.tsx
│  │  ├─ MemoryMeter.tsx         # RAM proses sendiri
│  │  ├─ StatusPill.tsx
│  │  ├─ LabelChip.tsx
│  │  ├─ Button.tsx
│  │  ├─ Tabs.tsx
│  │  └─ VirtualList.tsx         # hanya render baris yang terlihat
│  ├─ styles/
│  │  ├─ tokens.css              # CSS variables: dark dan light
│  │  └─ base.css
│  └─ lib/
│     └─ format.ts               # waktu relatif, durasi, dll.
│
├─ src-tauri/                    # Rust (logika dan akses sistem)
│  ├─ Cargo.toml
│  ├─ tauri.conf.json
│  ├─ capabilities/
│  │  └─ default.json            # izin yang boleh dipakai UI
│  ├─ icons/
│  └─ src/
│     ├─ main.rs
│     ├─ lib.rs                  # setup Tauri, daftar command
│     ├─ state.rs                # state aplikasi (client, session)
│     ├─ error.rs                # AppError, dikirim ke React sebagai pesan
│     ├─ commands/               # fungsi yang dipanggil dari React
│     │  ├─ mod.rs
│     │  ├─ auth.rs
│     │  ├─ merge_requests.rs
│     │  ├─ pipelines.rs
│     │  ├─ issues.rs
│     │  └─ system.rs            # info RAM
│     ├─ gitlab/
│     │  ├─ mod.rs
│     │  ├─ client.rs            # reqwest + header PRIVATE-TOKEN
│     │  └─ models.rs            # struct hasil parse JSON
│     └─ storage/
│        ├─ mod.rs
│        ├─ keychain.rs          # simpan dan baca token
│        └─ cache.rs             # cache lokal (opsional)
│
└─ docs/
   └─ design/                    # ekspor gambar dari canvas desain
```

## Arsitektur singkat

```text
React (UI)  --invoke-->  Rust command  --HTTPS-->  GitLab API
   ^                          |
   |                          +-- keychain (token)
   +------- data JSON --------+
```

- React memanggil fungsi Rust lewat `invoke`. `invoke` adalah cara UI memanggil command di backend.
- **Token tidak pernah masuk ke JavaScript.** Hanya Rust yang membacanya dari keychain.
- Rust memanggil GitLab API, lalu mengirim JSON kecil yang sudah dirapikan ke React.
- React menyimpan hasilnya di cache TanStack Query.

## GitLab API yang dipakai

Semua request memakai header `PRIVATE-TOKEN: <token>`. Cek endpoint terhadap dokumentasi versi GitLab kamu.

| Kebutuhan | Endpoint |
|---|---|
| User saat ini | `GET /api/v4/user` |
| MR assigned ke saya | `GET /api/v4/merge_requests?scope=assigned_to_me&state=opened` |
| Detail MR | `GET /api/v4/projects/:id/merge_requests/:iid` |
| Diff MR | `GET /api/v4/projects/:id/merge_requests/:iid/diffs` |
| Thread komentar | `GET /api/v4/projects/:id/merge_requests/:iid/discussions` |
| Approve MR | `POST /api/v4/projects/:id/merge_requests/:iid/approve` |
| Pipeline project | `GET /api/v4/projects/:id/pipelines` |
| Job pipeline | `GET /api/v4/projects/:id/pipelines/:pipeline_id/jobs` |
| Log job | `GET /api/v4/projects/:id/jobs/:job_id/trace` |
| Retry job | `POST /api/v4/projects/:id/jobs/:job_id/retry` |
| Issue assigned ke saya | `GET /api/v4/issues?scope=assigned_to_me&state=opened` |

Scope token:
- `read_api` untuk membaca.
- `api` tambahan, jika ingin approve, merge, dan komentar.

## Aturan hemat RAM

1. Render diff per file. Jangan render seluruh MR sekaligus.
2. Pakai virtual list untuk daftar panjang.
3. Jangan pakai library editor berat seperti Monaco.
4. Simpan cache di Rust atau SQLite. Jangan simpan data besar di state JavaScript.
5. Hentikan polling saat jendela tidak aktif. Polling adalah pengecekan ke server secara berkala.
6. Jangan pakai UI kit besar. Komponen sederhana sudah cukup.
7. Cek hasil nyata di Activity Monitor. Jumlahkan proses aplikasi dan semua proses WebKit atau WebContent miliknya.

## Design tokens

Diambil dari desain. Pindahkan ke `src/styles/tokens.css` sebagai CSS variables.

| Token | Dark | Light |
|---|---|---|
| `--bg` | `#0E1116` | `#F6F7F9` |
| `--panel` | `#151A22` | `#FFFFFF` |
| `--panel-alt` | `#1B212B` | `#EEF1F6` |
| `--border` | `#262E3A` | `#DDE2EA` |
| `--text` | `#E8ECF2` | `#14181F` |
| `--muted` | `#9AA6B8` | `#5B6779` |
| `--accent` | `#7AA2FF` | `#2F5FD0` |
| `--success` | `#5FD38D` | `#167A44` |
| `--danger` | `#FF7A7A` | `#B42318` |
| `--warning` | `#F5C451` | `#8A5A00` |

Font: IBM Plex Sans untuk teks, JetBrains Mono untuk kode, branch, dan ID.

## Memulai

Prasyarat:
- Rust (via `rustup`).
- Node.js 20 atau lebih baru.
- Dependency sistem Tauri. Lihat panduan prasyarat di dokumentasi Tauri untuk OS kamu.

Jalankan proyek (dari root repo):

```bash
pnpm install
pnpm tauri dev
```

Build rilis:

```bash
pnpm tauri build
```

## Roadmap

**0.1** Login, daftar MR, review MR (baca diff), pipeline dan log, daftar issue.

**0.2** Approve, komentar, retry job, close issue, notifikasi sistem.

**0.3** Cache SQLite, pencarian, pilih project yang di-pin dari dalam aplikasi.

**Nanti** Merge MR dari aplikasi, dukungan banyak akun GitLab.

## Lisensi

Belum ditentukan.
