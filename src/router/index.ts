import {
    DIVISI_PERMINTAAN,
    KUNCI_DIVISI,
    RUTE_PERMINTAAN,
} from "@/config/divisiPermintaan";
import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import { getMenuIcon } from "@/utils/menuIconMap";

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        // ── Auth ──────────────────────────────────────────────────────────
        {
            path: "/login",
            name: "Login",
            component: () => import("@/views/user/LoginView.vue"),
            meta: {
                title: "Login Aplikasi Manksi",
                layout: "BlankLayout",
                requiresAuth: false,
            },
        },

        // ── Dashboard ─────────────────────────────────────────────────────
        {
            path: "/",
            name: "Dashboard",
            component: () => import("@/views/DashboardView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                title: "Dashboard",
            },
        },

        // ── Daftar ───────────────────────────────────────────────────────
        {
            path: "/daftar/bahan/master",
            name: "MasterBahan",
            component: () => import("@/views/daftar/MasterBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "11",
                title: "Master Bahan",
            },
        },
        {
            path: "/daftar/bahan/jenis",
            name: "JenisBahan",
            component: () => import("@/views/daftar/JenisBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "25",
                title: "Jenis Bahan",
            },
        },
        {
            path: "/daftar/bahan/warna",
            name: "WarnaBahan",
            component: () => import("@/views/daftar/WarnaBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "26",
                title: "Warna Bahan",
            },
        },
        {
            path: "/daftar/bahan/gramasi",
            name: "GramasiBahan",
            component: () => import("@/views/daftar/GramasiBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "27",
                title: "Gramasi Bahan",
            },
        },
        {
            path: "/daftar/bahan/setting",
            name: "SettingBahan",
            component: () => import("@/views/daftar/SettingBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "28",
                title: "Setting Bahan",
            },
        },
        {
            path: "/daftar/barang-garmen",
            name: "BarangGarmen",
            component: () => import("@/views/daftar/BarangGarmenView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "58",
                title: "Barang Garmen",
            },
        },
        {
            path: "/daftar/accesories/master",
            name: "MasterAccesories",
            component: () => import("@/views/daftar/AccesoriesView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "30",
                title: "Master Accesories",
            },
        },
        {
            path: "/daftar/accesories/barang",
            name: "AccesoriesBarang",
            component: () => import("@/views/daftar/AccesoriesBarangView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "31",
                title: "Barang Accesories",
            },
        },
        {
            path: "/daftar/accesories/warna",
            name: "AccesoriesWarna",
            component: () => import("@/views/daftar/AccesoriesWarnaView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "32",
                title: "Warna Accesories",
            },
        },
        {
            path: "/daftar/accesories/ukuran",
            name: "AccesoriesUkuran",
            component: () => import("@/views/daftar/AccesoriesUkuranView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "33",
                title: "Ukuran Accesories",
            },
        },
        {
            path: "/daftar/accesories/keterangan",
            name: "AccesoriesKeterangan",
            component: () =>
                import("@/views/daftar/AccesoriesKeteranganView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "34",
                title: "Keterangan Accesories",
            },
        },
        {
            path: "/daftar/sparepart",
            name: "MasterSparepart",
            component: () => import("@/views/daftar/SparepartView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "35",
                title: "Master Sparepart",
            },
        },
        {
            path: "/daftar/obat",
            name: "MasterObat",
            component: () => import("@/views/daftar/ObatView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "24",
                title: "Master Obat",
            },
        },
        {
            path: "/daftar/aset-perusahaan",
            name: "MasterAset",
            component: () => import("@/views/daftar/AsetPerusahaanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "38",
                title: "Aset Perusahaan",
            },
        },
        {
            path: "/daftar/komponen",
            name: "MasterKomponen",
            component: () => import("@/views/daftar/KomponenView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "10",
                title: "Master Komponen",
            },
        },
        {
            path: "/daftar/komponen-spk",
            name: "IdentitasKomponenSPK",
            component: () =>
                import("@/views/daftar/IdentitasKomponenSpkView.vue"),
            meta: {
                title: "Identitas Komponen SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "18",
            },
        },
        {
            path: "/daftar/komponen-spk/create",
            name: "IdentitasKomponenSPKCreate",
            component: () =>
                import("@/views/daftar/IdentitasKomponenSpkCreateView.vue"),
            meta: {
                title: "Tambah Identitas Komponen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "18",
                browseRoute: "IdentitasKomponenSPK",
            },
        },
        {
            path: "/daftar/komponen-spk/edit/:nomor",
            name: "IdentitasKomponenSPKEdit",
            component: () =>
                import("@/views/daftar/IdentitasKomponenSpkCreateView.vue"),
            meta: {
                title: "Ubah Identitas Komponen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "18",
                browseRoute: "IdentitasKomponenSPK",
            },
        },
        {
            path: "/daftar/standart-output",
            name: "StandartOutput",
            component: () => import("@/views/daftar/StdOutputView.vue"),
            meta: {
                title: "Standar Output per Hari",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "29",
            },
        },
        {
            path: "/daftar/smv",
            name: "MasterSmv",
            component: () => import("@/views/daftar/SmvView.vue"),
            meta: {
                title: "Master SMV",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1329",
            },
        },
        {
            path: "/daftar/kapasitas-mingguan",
            name: "MasterKapasitasMingguan",
            component: () => import("@/views/daftar/KapasitasMingguanView.vue"),
            meta: {
                title: "Master Kapasitas Mingguan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1331",
            },
        },
        {
            path: "/daftar/uom",
            name: "MasterUom",
            component: () => import("@/views/daftar/UomView.vue"),
            meta: {
                title: "Unit of Measurement",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1332",
            },
        },
        {
            path: "/daftar/supplier",
            name: "MasterSupplier",
            component: () => import("@/views/daftar/SupplierView.vue"),
            meta: {
                title: "Master Supplier",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "12",
            },
        },
        {
            path: "/daftar/barang",
            name: "MasterBarang",
            component: () => import("@/views/daftar/BarangView.vue"),
            meta: {
                title: "Master Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "19", // Di navbar sebelumnya kamu menaruh ID 58, pastikan di db Hak Akses aslinya itu ID berapa ya (19 atau 58). Sesuai prompt-mu ini 19.
            },
        },
        {
            path: "/daftar/jenis-barang",
            name: "MasterJenisBarang",
            component: () => import("@/views/daftar/JenisBarangView.vue"),
            meta: {
                title: "Master Jenis Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "14",
            },
        },
        {
            path: "/daftar/customer",
            name: "MasterCustomer",
            component: () => import("@/views/daftar/CustomerView.vue"),
            meta: {
                title: "Master Customer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "20",
            },
        },
        {
            path: "/daftar/jenis-order",
            name: "MasterJenisOrder",
            component: () => import("@/views/daftar/JenisOrderView.vue"),
            meta: {
                title: "Master Jenis Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "22",
            },
        },
        {
            path: "/daftar/sales",
            name: "MasterSales",
            component: () => import("@/views/daftar/SalesView.vue"),
            meta: {
                title: "Master Sales",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "23",
            },
        },
        {
            path: "/daftar/cost-center",
            name: "CostCenter",
            component: () => import("@/views/daftar/CostCenterView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "39",
                title: "Cost Center",
            },
        },
        {
            path: "/daftar/account",
            name: "Account",
            component: () => import("@/views/daftar/AccountView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "40",
                title: "Account",
            },
        },
        {
            path: "/daftar/kelompok",
            name: "Kelompok",
            component: () => import("@/views/daftar/KelompokView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "41",
                title: "Kelompok",
            },
        },
        {
            path: "/daftar/jenis-pembayaran",
            name: "JenisPembayaran",
            component: () => import("@/views/daftar/JenisPembayaranView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "42",
                title: "Jenis Pembayaran",
            },
        },
        {
            path: "/daftar/berita-acara",
            name: "BapProduksiBrowse",
            component: () => import("@/views/daftar/BapProduksiView.vue"),
            meta: {
                title: "BAP dan Komplain Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "142",
            },
        },
        {
            path: "/daftar/berita-acara/create",
            name: "BapProduksiCreate",
            component: () => import("@/views/daftar/BapProduksiCreateView.vue"),
            meta: {
                title: "Tambah BAP Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "142",
            },
        },
        {
            path: "/daftar/berita-acara/edit/:nomor",
            name: "BapProduksiEdit",
            component: () => import("@/views/daftar/BapProduksiCreateView.vue"),
            meta: {
                title: "Ubah BAP Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "142",
            },
        },
        {
            path: "/daftar/berita-acara/print/:nomor",
            name: "BapProduksiPrint",
            component: () => import("@/views/daftar/BapProduksiPrintView.vue"),
            meta: {
                title: "Cetak Berita Acara",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/daftar/complain-customer",
            name: "ComplainCustomerBrowse",
            component: () => import("@/views/daftar/ComplainCustomerView.vue"),
            meta: {
                title: "Complain Customer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "36",
            },
        },
        {
            path: "/daftar/complain-customer/create",
            name: "ComplainCustomerCreate",
            component: () =>
                import("@/views/daftar/ComplainCustomerFormView.vue"),
            meta: {
                title: "Tambah Complain Customer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "36",
            },
        },
        {
            path: "/daftar/complain-customer/edit/:nomor",
            name: "ComplainCustomerEdit",
            component: () =>
                import("@/views/daftar/ComplainCustomerFormView.vue"),
            meta: {
                title: "Ubah Complain Customer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "36",
            },
        },
        {
            path: "/daftar/kendala",
            name: "KendalaBrowse",
            component: () => import("@/views/daftar/KendalaView.vue"),
            meta: {
                title: "Kendala",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "37",
            },
        },
        {
            path: "/daftar/kendala/create",
            name: "KendalaCreate",
            component: () => import("@/views/daftar/KendalaFormView.vue"),
            meta: {
                title: "Tambah Kendala",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "37",
            },
        },
        {
            path: "/daftar/kendala/edit/:nomor",
            name: "KendalaEdit",
            component: () => import("@/views/daftar/KendalaFormView.vue"),
            meta: {
                title: "Ubah Kendala",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "37",
            },
        },

        // ── Pembelian ─────────────────────────────────────────────────────
        {
            path: "/pembelian/mkb",
            name: "MkbBrowse",
            component: () => import("@/views/pembelian/MkbView.vue"),
            meta: {
                title: "Memo Kebutuhan Bahan (MKB)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "51",
            },
        },
        {
            path: "/pembelian/mkb/create",
            name: "MkbFormCreate",
            component: () => import("@/views/pembelian/MkbFormView.vue"),
            meta: {
                title: "Buat Memo Kebutuhan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "51",
            },
        },
        {
            path: "/pembelian/mkb/edit/:nomor",
            name: "MkbFormEdit",
            component: () => import("@/views/pembelian/MkbFormView.vue"),
            meta: {
                title: "Ubah Memo Kebutuhan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "51",
            },
        },
        {
            path: "/pembelian/mkb/print",
            name: "MkbPrint",
            component: () => import("@/views/pembelian/MkbPrintView.vue"),
            meta: {
                title: "Cetak MKB",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/po-bahan",
            name: "PoBahan",
            component: () => import("@/views/pembelian/PoBahanView.vue"),
            meta: {
                title: "PO Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
            },
        },
        {
            path: "/pembelian/po-bahan/create",
            name: "PoBahanCreate",
            component: () => import("@/views/pembelian/PoBahanFormHost.vue"),
            meta: {
                title: "Buat PO Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
                browseRoute: "PoBahan",
            },
        },
        {
            path: "/pembelian/po-bahan/edit/:nomor",
            name: "PoBahanEdit",
            component: () => import("@/views/pembelian/PoBahanFormHost.vue"),
            meta: {
                title: "Ubah PO Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
                browseRoute: "PoBahan",
            },
        },
        {
            path: "/pembelian/po-bahan/print/:nomor",
            name: "PoBahanPrint",
            component: () => import("@/views/pembelian/PoBahanPrintView.vue"),
            meta: {
                title: "Cetak PO Bahan",
                layout: "BlankLayout", // Gunakan layout kosong agar sidebar/header aplikasi tidak ikut tercetak
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/rekap-belanja",
            name: "RekapBelanja",
            component: () => import("@/views/pembelian/RekapBelanjaView.vue"),
            meta: {
                title: "Rekap Belanja",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "972",
            },
        },
        {
            path: "/pembelian/rekap-belanja/create",
            name: "RekapBelanjaCreate",
            component: () =>
                import("@/views/pembelian/RekapBelanjaFormView.vue"),
            meta: {
                title: "Buat Rekap Belanja",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "972",
                browseRoute: "RekapBelanja",
            },
        },
        {
            path: "/pembelian/rekap-belanja/edit/:nomor",
            name: "RekapBelanjaEdit",
            component: () =>
                import("@/views/pembelian/RekapBelanjaFormView.vue"),
            meta: {
                title: "Ubah Rekap Belanja",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "972",
                browseRoute: "RekapBelanja",
            },
        },
        {
            // Host PO External (Pembelian) — PO External MMT dilebur ke sini,
            // cabang P02/P05/MT1 menampilkan tabel/form MMT tertanam.
            path: "/pembelian/po-external",
            alias: "/pembelian/po-external-garmen",
            name: "PoExternalGarmenBrowse",
            component: () =>
                import("@/views/pembelian/PoExternalGarmenView.vue"),
            meta: {
                title: "PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
            },
        },
        {
            path: "/pembelian/po-external/create",
            alias: "/pembelian/po-external-garmen/create",
            name: "PoExternalGarmenCreate",
            // Host memilih form Garmen/MMT dari ?cab= (P02/P05/MT1 = MMT).
            component: () => import("@/views/pembelian/PoExternalFormHost.vue"),
            meta: {
                title: "Buat PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
                browseRoute: "PoExternalGarmenBrowse",
            },
        },
        {
            path: "/pembelian/po-external/edit/:nomor",
            alias: "/pembelian/po-external-garmen/edit/:nomor",
            name: "PoExternalGarmenEdit",
            component: () => import("@/views/pembelian/PoExternalFormHost.vue"),
            meta: {
                title: "Ubah PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
                browseRoute: "PoExternalGarmenBrowse",
            },
        },
        {
            path: "/pembelian/po-external/print/:nomor",
            alias: "/pembelian/po-external-garmen/print/:nomor",
            name: "PoExternalGarmenPrint",
            component: () =>
                import("@/views/pembelian/PoExternalGarmenPrintView.vue"),
            meta: {
                title: "Cetak PO External",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/uang-muka",
            name: "UangMuka",
            component: () => import("@/views/pembelian/UangMukaView.vue"),
            meta: {
                title: "Uang Muka",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "315",
            },
        },
        {
            path: "/pembelian/input-faktur-pajak",
            name: "InputFakturPajak",
            component: () =>
                import("@/views/pembelian/InputFakturPajakView.vue"),
            meta: {
                title: "Input Faktur Pajak Voucher",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "974",
            },
        },
        {
            path: "/pembelian/petty-cash",
            name: "PettyCash",
            component: () => import("@/views/pembelian/PettyCashView.vue"),
            meta: {
                title: "Petty Cash",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "973",
            },
        },
        {
            path: "/pembelian/petty-cash/realisasi/:nomor",
            name: "PettyCashRealisasiForm",
            component: () =>
                import("@/views/pembelian/PettyCashRealisasiFormView.vue"),
            meta: {
                title: "Realisasi Petty Cash",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "973",
                browseRoute: "PettyCash",
            },
        },
        {
            path: "/pembelian/petty-cash/penyelesaian/:nomor",
            name: "PettyCashPenyelesaian",
            component: () =>
                import("@/views/pembelian/UangMukaPenyelesaianFormView.vue"),
            meta: {
                title: "Penyelesaian Dana Belanja",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "973",
                browseRoute: "PettyCash",
            },
        },
        {
            path: "/pembelian/petty-cash/print-penyelesaian/:nomor",
            name: "PettyCashPenyelesaianPrint",
            component: () =>
                import("@/views/pembelian/UangMukaPenyelesaianPrintView.vue"),
            meta: {
                title: "Cetak Penyelesaian Dana Belanja",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/uang-muka/print-pengajuan/:nomor",
            name: "PengajuanUangMukaPrint",
            component: () =>
                import("@/views/pembelian/PengajuanUangMukaPrintView.vue"),
            meta: {
                title: "Cetak Bukti Pengajuan Uang Muka",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/uang-muka/realisasi/:nomor",
            name: "UangMukaRealisasiForm",
            component: () =>
                import("@/views/pembelian/UangMukaRealisasiFormView.vue"),
            meta: {
                title: "Realisasi Uang Muka",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "315",
                browseRoute: "UangMuka",
            },
        },
        {
            path: "/pembelian/uang-muka/print/:nomor",
            name: "UangMukaPrint",
            component: () => import("@/views/pembelian/UangMukaPrintView.vue"),
            meta: {
                title: "Cetak Bukti Kasbon",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/uang-muka/print-penyerahan/:nomor",
            name: "UangMukaPenyerahanPrint",
            component: () =>
                import("@/views/pembelian/UangMukaPenyerahanPrintView.vue"),
            meta: {
                title: "Penyerahan Dana Belanja",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/uang-muka/penyelesaian/:nomor",
            name: "UangMukaPenyelesaianForm",
            component: () =>
                import("@/views/pembelian/UangMukaPenyelesaianFormView.vue"),
            meta: {
                title: "Penyelesaian Uang Muka",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "315",
                browseRoute: "UangMuka",
            },
        },
        {
            path: "/pembelian/uang-muka/print-penyelesaian/:nomor",
            name: "UangMukaPenyelesaianPrint",
            component: () =>
                import("@/views/pembelian/UangMukaPenyelesaianPrintView.vue"),
            meta: {
                title: "Cetak Penyelesaian Uang Muka",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/pembelian/pengajuan-transfer",
            name: "PengajuanTransferBrowse",
            component: () =>
                import("@/views/pembelian/PengajuanTransferView.vue"),
            meta: {
                title: "Pengajuan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "958",
            },
        },
        {
            path: "/pembelian/pengajuan-transfer/create",
            name: "PengajuanTransferCreate",
            component: () =>
                import("@/views/pembelian/PengajuanTransferFormView.vue"),
            meta: {
                title: "Tambah Pengajuan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "958",
                browseRoute: "PengajuanTransferBrowse",
            },
        },
        {
            path: "/pembelian/pengajuan-transfer/edit/:nomor",
            name: "PengajuanTransferEdit",
            component: () =>
                import("@/views/pembelian/PengajuanTransferFormView.vue"),
            meta: {
                title: "Ubah Pengajuan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "958",
                browseRoute: "PengajuanTransferBrowse",
            },
        },
        {
            path: "/pembelian/pengajuan-transfer/realisasi/:nomor",
            name: "PengajuanTransferRealisasi",
            component: () =>
                import("@/views/pembelian/PengajuanTransferFormView.vue"),
            meta: {
                title: "Realisasi Pengajuan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "958",
                browseRoute: "PengajuanTransferBrowse",
                isRealisasi: true,
            },
        },
        {
            path: "/pembelian/pengajuan-transfer/print/:nomor",
            name: "PengajuanTransferPrint",
            component: () =>
                import("@/views/pembelian/PengajuanTransferPrintView.vue"),
            meta: {
                title: "Cetak Pengajuan Transfer",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "958",
            },
        },
        {
            path: "/pembelian/tindak-lanjut-qc",
            name: "TindakLanjutQc",
            component: () => import("@/views/pembelian/TindakLanjutQcView.vue"),
            meta: {
                title: "Tindak Lanjut QC Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "187",
            },
        },
        {
            path: "/pembelian/setting-harga-bahan",
            redirect: "/pembelian/setting-harga-bahan/garmen",
        },
        {
            path: "/pembelian/setting-harga-bahan/garmen",
            name: "SettingHargaGarmen",
            component: () =>
                import("@/views/pembelian/setting-harga-bahan/SettingHargaGarmenView.vue"),
            meta: {
                title: "Setting Harga Bahan Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "210",
            },
        },
        {
            path: "/pembelian/setting-harga-bahan/mmt",
            name: "SettingHargaMmt",
            component: () =>
                import("@/views/pembelian/setting-harga-bahan/SettingHargaMmtView.vue"),
            meta: {
                title: "Setting Harga Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "211",
            },
        },
        {
            path: "/pembelian/setting-harga-bahan/spanduk",
            name: "SettingHargaSpanduk",
            component: () =>
                import("@/views/pembelian/setting-harga-bahan/SettingHargaSpandukView.vue"),
            meta: {
                title: "Setting Harga Bahan Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "212",
            },
        },
        // ── PPIC ──────────────────────────────────────────────────────────
        {
            path: "/ppic/proof",
            name: "ProofBrowse",
            component: () => import("@/views/ppic/ProofView.vue"),
            meta: {
                title: "Proof Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "122",
            },
        },
        {
            path: "/ppic/proof/create",
            name: "ProofCreate",
            component: () => import("@/views/ppic/ProofFormView.vue"),
            meta: {
                title: "Buat Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "122",
            },
        },
        {
            path: "/ppic/proof/edit/:nomor",
            name: "ProofEdit",
            component: () => import("@/views/ppic/ProofFormView.vue"),
            meta: {
                title: "Ubah Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "122",
            },
        },
        {
            path: "/garmen/cetak-bast",
            name: "CetakBastBrowse",
            component: () => import("@/views/garmen/CetakBastView.vue"),
            meta: {
                title: "Cetak BAST",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "117",
            },
        },
        {
            path: "/garmen/cetak-bast/create",
            name: "CetakBastFormCreate",
            component: () => import("@/views/garmen/CetakBastFormView.vue"),
            meta: {
                title: "Buat BAST Baru",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "117",
            },
        },
        {
            path: "/garmen/cetak-bast/edit/:nomor",
            name: "CetakBastFormEdit",
            component: () => import("@/views/garmen/CetakBastFormView.vue"),
            meta: {
                title: "Ubah BAST",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "117",
            },
        },
        {
            path: "/garmen/cetak-bast/print/:nomor",
            name: "CetakBastPrint",
            component: () => import("@/views/garmen/CetakBastPrintView.vue"),
            meta: {
                title: "Cetak BAST MAP",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/ppic/spk",
            name: "PpicSpkBrowse",
            component: () => import("@/views/ppic/SpkView.vue"),
            meta: {
                title: "SPK (Surat Perintah Kerja)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "152",
            },
        },
        {
            path: "/ppic/spk/create",
            name: "PpicSpkCreate",
            component: () => import("@/views/ppic/SpkFormView.vue"),
            meta: {
                title: "Buat SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "152",
                browseRoute: "PpicSpkBrowse",
            },
        },
        {
            path: "/ppic/spk/edit/:nomor",
            name: "PpicSpkEdit",
            component: () => import("@/views/ppic/SpkFormView.vue"),
            meta: {
                title: "Ubah SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "152",
                browseRoute: "PpicSpkBrowse",
            },
        },
        {
            path: "/ppic/spk/print/:nomor",
            name: "PpicSpkPrint",
            component: () => import("@/views/ppic/SpkPrintView.vue"),
            meta: {
                title: "Cetak SPK",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/ppic/planning-spk",
            name: "PpicPlanningSpk",
            component: () => import("@/views/ppic/PlanningSpkView.vue"),
            meta: {
                title: "Planning SPK PPIC",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "56",
            },
        },
        {
            path: "/ppic/planning-spk/create",
            name: "PpicPlanningSpkCreate",
            component: () => import("@/views/ppic/PlanningSpkFormView.vue"),
            meta: {
                title: "Buat Planning SPK PPIC",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "56",
                browseRoute: "PpicPlanningSpk",
            },
        },
        {
            path: "/ppic/planning-spk/edit/:nomor",
            name: "PpicPlanningSpkEdit",
            component: () => import("@/views/ppic/PlanningSpkFormView.vue"),
            meta: {
                title: "Ubah Planning SPK PPIC",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "56",
                browseRoute: "PpicPlanningSpk",
            },
        },
        {
            path: "/ppic/planning-spk/print/:nomor",
            name: "PpicPlanningSpkPrint",
            component: () => import("@/views/ppic/PlanningSpkPrintView.vue"),
            meta: {
                title: "Cetak Planning SPK PPIC",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        // router/index.ts
        {
            path: "/ppic/penjadwalan",
            name: "PenjadwalanPpic",
            component: () => import("@/views/ppic/PenjadwalanPpicView.vue"),
            meta: {
                title: "Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "176",
            },
        },
        {
            path: "/ppic/penjadwalan/create",
            name: "PenjadwalanPpicCreate",
            component: () => import("@/views/ppic/PenjadwalanPpicFormView.vue"),
            meta: {
                title: "Tambah Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "176",
            },
        },
        {
            path: "/ppic/penjadwalan/edit/:nomor",
            name: "PenjadwalanPpicEdit",
            component: () => import("@/views/ppic/PenjadwalanPpicFormView.vue"),
            meta: {
                title: "Ubah Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "176",
            },
        },
        {
            path: "/ppic/lhk-marker",
            name: "PpicLhkMarker",
            component: () => import("@/views/ppic/LhkMarkerView.vue"),
            meta: {
                title: "LHK Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "179",
            },
        },
        {
            path: "/ppic/lhk-marker/create",
            name: "PpicLhkMarkerCreate",
            component: () => import("@/views/ppic/LhkMarkerFormView.vue"),
            meta: {
                title: "Buat LHK Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "179",
                browseRoute: "PpicLhkMarker",
            },
        },
        {
            path: "/ppic/lhk-marker/edit/:nomor",
            name: "PpicLhkMarkerEdit",
            component: () => import("@/views/ppic/LhkMarkerFormView.vue"),
            meta: {
                title: "Ubah LHK Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "179",
                browseRoute: "PpicLhkMarker",
            },
        },
        {
            path: "/ppic/konfirmasi-pra-order",
            name: "KonfirmasiPraOrder",
            component: () => import("@/views/ppic/KonfirmasiPraOrderView.vue"),
            meta: {
                title: "Konfirmasi Pra Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1325",
            },
        },

        // ── Spanduk ───────────────────────────────────────────────────────
        {
            path: "/spanduk/daftar/master-bahan",
            name: "SpandukMasterBahan",
            component: () =>
                import("@/views/spanduk/daftar/MasterBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Master Bahan Spanduk",
            },
        },
        {
            path: "/spanduk/daftar/bahan-penolong",
            name: "SpandukBahanPenolong",
            component: () =>
                import("@/views/spanduk/daftar/BahanPenolongView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Bahan Penolong Spanduk",
            },
        },
        {
            path: "/spanduk/daftar/toleransi",
            name: "SpandukToleransi",
            component: () => import("@/views/spanduk/daftar/ToleransiView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Toleransi Spanduk",
            },
        },
        {
            path: "/spanduk/daftar/master-bs",
            name: "SpandukMasterBs",
            component: () => import("@/views/spanduk/daftar/MasterBsView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Master BS",
            },
        },

        {
            path: "/spanduk/lhk/lhk-design",
            name: "SpandukLhkDesign",
            component: () => import("@/views/spanduk/lhk/LhkDesignView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Design",
            },
        },
        {
            path: "/spanduk/lhk/lhk-design/form",
            name: "SpandukLhkDesignCreate",
            component: () =>
                import("@/views/spanduk/lhk/LhkDesignFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Design",
                browseRoute: "SpandukLhkDesign",
            },
        },
        {
            path: "/spanduk/lhk/lhk-design/form/:nomor",
            name: "SpandukLhkDesignEdit",
            component: () =>
                import("@/views/spanduk/lhk/LhkDesignFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Design",
                browseRoute: "SpandukLhkDesign",
            },
        },
        {
            path: "/spanduk/lhk/lhk-hapus-plankan",
            name: "SpandukLhkHapusPlankan",
            component: () =>
                import("@/views/spanduk/lhk/LhkHapusPlankanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Hapus Plankan",
            },
        },
        {
            path: "/spanduk/lhk/lhk-hapus-plankan/form",
            name: "SpandukLhkHapusPlankanCreate",
            component: () =>
                import("@/views/spanduk/lhk/LhkHapusPlankanFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Hapus Plankan",
                browseRoute: "SpandukLhkHapusPlankan",
            },
        },
        {
            path: "/spanduk/lhk/lhk-hapus-plankan/form/:nomor",
            name: "SpandukLhkHapusPlankanEdit",
            component: () =>
                import("@/views/spanduk/lhk/LhkHapusPlankanFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Hapus Plankan",
                browseRoute: "SpandukLhkHapusPlankan",
            },
        },
        {
            path: "/spanduk/lhk/lhk-hapus-plankan/print/:nomor",
            name: "SpandukLhkHapusPlankanPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkHapusPlankanPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Hapus Plankan",
            },
        },
        {
            path: "/spanduk/lhk/lhk-afdruk",
            name: "SpandukLhkAfdruk",
            component: () => import("@/views/spanduk/lhk/LhkAfdrukView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Afdruk",
            },
        },
        {
            path: "/spanduk/lhk/lhk-afdruk/form",
            name: "SpandukLhkAfdrukCreate",
            component: () =>
                import("@/views/spanduk/lhk/LhkAfdrukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Afdruk",
                browseRoute: "SpandukLhkAfdruk",
            },
        },
        {
            path: "/spanduk/lhk/lhk-afdruk/form/:nomor",
            name: "SpandukLhkAfdrukEdit",
            component: () =>
                import("@/views/spanduk/lhk/LhkAfdrukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Afdruk",
                browseRoute: "SpandukLhkAfdruk",
            },
        },
        {
            path: "/spanduk/lhk/lhk-afdruk/print/:nomor",
            name: "SpandukLhkAfdrukPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkAfdrukPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Afdruk",
            },
        },
        {
            path: "/spanduk/lhk/lhk-tinta",
            name: "SpandukLhkTinta",
            component: () => import("@/views/spanduk/lhk/LhkTintaView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Pemakaian Obat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-tinta/form",
            name: "SpandukLhkTintaCreate",
            component: () => import("@/views/spanduk/lhk/LhkTintaFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Pemakaian Obat",
                browseRoute: "SpandukLhkTinta",
            },
        },
        {
            path: "/spanduk/lhk/lhk-tinta/form/:nomor",
            name: "SpandukLhkTintaEdit",
            component: () => import("@/views/spanduk/lhk/LhkTintaFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Pemakaian Obat",
                browseRoute: "SpandukLhkTinta",
            },
        },
        {
            path: "/spanduk/lhk/lhk-tinta/print/:nomor",
            name: "SpandukLhkTintaPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkTintaPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Pemakaian Obat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-cetak",
            name: "SpandukLhkCetak",
            component: () => import("@/views/spanduk/lhk/LhkCetakView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Cetak",
            },
        },
        {
            path: "/spanduk/lhk/lhk-cetak/form",
            name: "SpandukLhkCetakCreate",
            component: () => import("@/views/spanduk/lhk/LhkCetakFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Cetak",
                browseRoute: "SpandukLhkCetak",
            },
        },
        {
            path: "/spanduk/lhk/lhk-cetak/form/:nomor",
            name: "SpandukLhkCetakEdit",
            component: () => import("@/views/spanduk/lhk/LhkCetakFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Cetak",
                browseRoute: "SpandukLhkCetak",
            },
        },
        {
            path: "/spanduk/lhk/lhk-cetak/print/:nomor",
            name: "SpandukLhkCetakPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkCetakPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Cetak",
            },
        },
        {
            path: "/spanduk/lhk/lhk-quiring",
            name: "SpandukLhkQuiring",
            component: () => import("@/views/spanduk/lhk/LhkQuiringView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1224",
                title: "LHK Quiring",
            },
        },
        {
            path: "/spanduk/lhk/lhk-quiring/form",
            name: "SpandukLhkQuiringCreate",
            component: () =>
                import("@/views/spanduk/lhk/LhkQuiringFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1224",
                title: "Tambah LHK Quiring",
                browseRoute: "SpandukLhkQuiring",
            },
        },
        {
            path: "/spanduk/lhk/lhk-quiring/form/:nomor",
            name: "SpandukLhkQuiringEdit",
            component: () =>
                import("@/views/spanduk/lhk/LhkQuiringFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1224",
                title: "Ubah LHK Quiring",
                browseRoute: "SpandukLhkQuiring",
            },
        },
        {
            path: "/spanduk/lhk/lhk-quiring/print/:nomor",
            name: "SpandukLhkQuiringPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkQuiringPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Quiring",
            },
        },
        {
            path: "/spanduk/lhk/lhk-bs",
            name: "SpandukLhkBs",
            component: () => import("@/views/spanduk/lhk/LhkBsView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK BS (Bad Stock)",
            },
        },
        {
            path: "/spanduk/lhk/lhk-bs/form",
            name: "SpandukLhkBsCreate",
            component: () => import("@/views/spanduk/lhk/LhkBsFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK BS",
                browseRoute: "SpandukLhkBs",
            },
        },
        {
            path: "/spanduk/lhk/lhk-bs/form/:nomor",
            name: "SpandukLhkBsEdit",
            component: () => import("@/views/spanduk/lhk/LhkBsFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK BS",
                browseRoute: "SpandukLhkBs",
            },
        },
        {
            path: "/spanduk/lhk/lhk-bs/print/:nomor",
            name: "SpandukLhkBsPrint",
            component: () => import("@/views/spanduk/lhk/LhkBsPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK BS",
            },
        },
        {
            path: "/spanduk/lhk/lhk-jahit",
            name: "SpandukLhkJahit",
            component: () => import("@/views/spanduk/lhk/LhkJahitView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1222",
                title: "LHK Jahit",
            },
        },
        {
            path: "/spanduk/lhk/lhk-jahit/form",
            name: "SpandukLhkJahitCreate",
            component: () => import("@/views/spanduk/lhk/LhkJahitFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1222",
                title: "Tambah LHK Jahit",
                browseRoute: "SpandukLhkJahit",
            },
        },
        {
            path: "/spanduk/lhk/lhk-jahit/form/:nomor",
            name: "SpandukLhkJahitEdit",
            component: () => import("@/views/spanduk/lhk/LhkJahitFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1222",
                title: "Ubah LHK Jahit",
                browseRoute: "SpandukLhkJahit",
            },
        },
        {
            path: "/spanduk/lhk/lhk-jahit/print/:nomor",
            name: "SpandukLhkJahitPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkJahitPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Jahit",
            },
        },
        {
            path: "/spanduk/lhk/lhk-lipat",
            name: "SpandukLhkLipat",
            component: () => import("@/views/spanduk/lhk/LhkLipatView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1223",
                title: "LHK Lipat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-lipat/form",
            name: "SpandukLhkLipatCreate",
            component: () => import("@/views/spanduk/lhk/LhkLipatFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1223",
                title: "Tambah LHK Lipat",
                browseRoute: "SpandukLhkLipat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-lipat/form/:nomor",
            name: "SpandukLhkLipatEdit",
            component: () => import("@/views/spanduk/lhk/LhkLipatFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1223",
                title: "Ubah LHK Lipat",
                browseRoute: "SpandukLhkLipat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-lipat/print/:nomor",
            name: "SpandukLhkLipatPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkLipatPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Lipat",
            },
        },
        {
            path: "/spanduk/lhk/lhk-proof",
            name: "SpandukLhkProof",
            component: () => import("@/views/spanduk/lhk/LhkProofView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Proof",
            },
        },
        {
            path: "/spanduk/lhk/lhk-proof/form",
            name: "SpandukLhkProofCreate",
            component: () => import("@/views/spanduk/lhk/LhkProofFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Proof",
                browseRoute: "SpandukLhkProof",
            },
        },
        {
            path: "/spanduk/lhk/lhk-proof/form/:nomor",
            name: "SpandukLhkProofEdit",
            component: () => import("@/views/spanduk/lhk/LhkProofFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Proof",
                browseRoute: "SpandukLhkProof",
            },
        },
        {
            path: "/spanduk/lhk/lhk-proof/print/:nomor",
            name: "SpandukLhkProofPrint",
            component: () =>
                import("@/views/spanduk/lhk/LhkProofPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak LHK Proof",
            },
        },
        {
            path: "/spanduk/lhk/lhk-koli",
            name: "SpandukLhkKoli",
            component: () => import("@/views/spanduk/lhk/LhkKoliView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "LHK Koli",
            },
        },
        {
            path: "/spanduk/lhk/lhk-koli/form",
            name: "SpandukLhkKoliCreate",
            component: () => import("@/views/spanduk/lhk/LhkKoliFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Tambah LHK Koli",
                browseRoute: "SpandukLhkKoli",
            },
        },
        {
            path: "/spanduk/lhk/lhk-koli/form/:nomor",
            name: "SpandukLhkKoliEdit",
            component: () => import("@/views/spanduk/lhk/LhkKoliFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Ubah LHK Koli",
                browseRoute: "SpandukLhkKoli",
            },
        },
        {
            path: "/spanduk/lhk/lhk-koli/lembar/:nomor",
            name: "SpandukLhkKoliLembar",
            component: () =>
                import("@/views/spanduk/lhk/LhkKoliLembarView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Lembar LHK Koli",
            },
        },
        {
            path: "/spanduk/bast-map",
            name: "SpandukBastMap",
            component: () => import("@/views/spanduk/BastMapSpandukView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                title: "Cetak BAST MAP Spanduk",
            },
        },
        {
            path: "/spanduk/bast-map/form",
            name: "SpandukBastMapCreate",
            component: () =>
                import("@/views/spanduk/BastMapSpandukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                altMenuIds: ["117"],
                title: "Buat BAST MAP Spanduk",
                browseRoute: "SpandukBastMap",
            },
        },
        {
            path: "/spanduk/bast-map/form/:nomor",
            name: "SpandukBastMapEdit",
            component: () =>
                import("@/views/spanduk/BastMapSpandukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "4",
                altMenuIds: ["117"],
                title: "Ubah BAST MAP Spanduk",
                browseRoute: "SpandukBastMap",
            },
        },
        {
            path: "/spanduk/bast-map/print/:nomor",
            name: "SpandukBastMapPrint",
            component: () =>
                import("@/views/spanduk/BastMapSpandukPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                title: "Cetak BAST MAP Spanduk",
            },
        },
        {
            path: "/spanduk/mutasi-marketing",
            name: "SpandukMutasiMarketing",
            component: () =>
                import("@/views/spanduk/MutasiMarketingSpandukView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1327",
                title: "Form Mutasi (Sample)",
            },
        },
        {
            path: "/spanduk/mutasi-marketing/form",
            name: "SpandukMutasiMarketingCreate",
            component: () =>
                import("@/views/spanduk/MutasiMarketingSpandukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1327",
                title: "Buat Form Mutasi (Sample)",
                browseRoute: "SpandukMutasiMarketing",
            },
        },
        {
            path: "/spanduk/mutasi-marketing/form/:nomor",
            name: "SpandukMutasiMarketingEdit",
            component: () =>
                import("@/views/spanduk/MutasiMarketingSpandukFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1327",
                title: "Ubah Form Mutasi (Sample)",
                browseRoute: "SpandukMutasiMarketing",
            },
        },
        {
            path: "/spanduk/mutasi-marketing/print/:nomor",
            name: "SpandukMutasiMarketingPrint",
            component: () =>
                import("@/views/spanduk/MutasiMarketingSpandukPrintView.vue"),
            meta: {
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "1327",
                title: "Cetak Form Mutasi (Sample)",
            },
        },
        {
            path: "/spanduk/pemakaian-bahan",
            name: "SpandukPemakaianBahan",
            component: () => import("@/views/spanduk/PemakaianBahanView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "2001",
                title: "Pemakaian Bahan",
            },
        },
        {
            path: "/spanduk/pemakaian-bahan/create",
            name: "SpandukPemakaianBahanCreate",
            component: () =>
                import("@/views/spanduk/PemakaianBahanFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "2001",
                title: "Tambah Pemakaian Bahan",
            },
        },
        {
            path: "/spanduk/pemakaian-bahan/edit/:nomor",
            name: "SpandukPemakaianBahanEdit",
            component: () =>
                import("@/views/spanduk/PemakaianBahanFormView.vue"),
            meta: {
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "2001",
                title: "Ubah Pemakaian Bahan",
            },
        },
        // {
        //   path: "/spanduk/mutasi-produksi",
        //   name: "SpandukMutasiProduksi",
        //   component: () => import("@/views/spanduk/MutasiProduksiSpandukView.vue"),
        //   meta: {
        //     layout: "DefaultLayout",
        //     requiresAuth: true,
        //     menuId: "4",
        //     title: "Mutasi Produksi Spanduk",
        //   },
        // },
        // {
        //   path: "/spanduk/mutasi-produksi/form",
        //   name: "SpandukMutasiProduksiCreate",
        //   component: () =>
        //     import("@/views/spanduk/MutasiProduksiSpandukFormView.vue"),
        //   meta: {
        //     layout: "DefaultLayout",
        //     requiresAuth: true,
        //     menuId: "4",
        //     title: "Tambah Mutasi Produksi Spanduk",
        //     browseRoute: "SpandukMutasiProduksi",
        //   },
        // },
        // {
        //   path: "/spanduk/mutasi-produksi/form/:nomor",
        //   name: "SpandukMutasiProduksiEdit",
        //   component: () =>
        //     import("@/views/spanduk/MutasiProduksiSpandukFormView.vue"),
        //   meta: {
        //     layout: "DefaultLayout",
        //     requiresAuth: true,
        //     menuId: "4",
        //     title: "Ubah Mutasi Produksi Spanduk",
        //     browseRoute: "SpandukMutasiProduksi",
        //   },
        // },
        // {
        //   path: "/spanduk/mutasi-produksi/print/:nomor",
        //   name: "SpandukMutasiProduksiPrint",
        //   component: () =>
        //     import("@/views/spanduk/MutasiProduksiSpandukPrintView.vue"),
        //   meta: {
        //     layout: "BlankLayout",
        //     requiresAuth: true,
        //     title: "Cetak Mutasi Produksi Spanduk",
        //   },
        // },
        {
            path: "/spanduk/stbj",
            name: "SpandukStbjBrowse",
            component: () => import("@/views/garmen/StbjView.vue"),
            meta: {
                title: "STBJ Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/stbj/create",
            name: "SpandukStbjCreate",
            component: () => import("@/views/garmen/StbjFormView.vue"),
            meta: {
                title: "Tambah STBJ Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
                browseRoute: "SpandukStbjBrowse",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/stbj/edit/:nomor",
            name: "SpandukStbjEdit",
            component: () => import("@/views/garmen/StbjFormView.vue"),
            meta: {
                title: "Ubah STBJ Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
                browseRoute: "SpandukStbjBrowse",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/jadwal-kirim",
            name: "SpandukJadwalKirimBrowse",
            component: () => import("@/views/penjualan/JadwalKirimView.vue"),
            meta: {
                title: "Jadwal Kirim Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/jadwal-kirim/create",
            name: "SpandukJadwalKirimCreate",
            component: () =>
                import("@/views/penjualan/JadwalKirimFormView.vue"),
            meta: {
                title: "Tambah Jadwal Kirim Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
                browseRoute: "SpandukJadwalKirimBrowse",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/jadwal-kirim/edit/:nomor",
            name: "SpandukJadwalKirimEdit",
            component: () =>
                import("@/views/penjualan/JadwalKirimFormView.vue"),
            meta: {
                title: "Ubah Jadwal Kirim Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
                browseRoute: "SpandukJadwalKirimBrowse",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },
        {
            path: "/spanduk/approval-sj",
            name: "SpandukApprovalSjBrowse",
            component: () => import("@/views/penjualan/ApprovalSjView.vue"),
            meta: {
                title: "Approval Surat Jalan Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "165",
                gudangTetap: { kode: "WH002", nama: "GUDANG JADI P2" },
            },
        },

        // ── Gudang ──────────────────────────────────────────────────────────
        {
            path: "/gudang/validasi-terima-stbj",
            name: "GudangValidasiTerimaStbj",
            component: () =>
                import("@/views/gudang/ValidasiTerimaStbjView.vue"),
            meta: {
                title: "Validasi Terima STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "573",
            },
        },
        {
            path: "/gudang/validasi-terima-stbj/form",
            name: "GudangValidasiTerimaStbjForm",
            component: () =>
                import("@/views/gudang/ValidasiTerimaStbjFormView.vue"),
            meta: {
                title: "Terima FG (Scan Koli)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "573",
                browseRoute: "GudangValidasiTerimaStbj",
            },
        },
        {
            path: "/gudang/validasi-terima-stbj/form/:nomor",
            name: "GudangValidasiTerimaStbjFormEdit",
            component: () =>
                import("@/views/gudang/ValidasiTerimaStbjFormView.vue"),
            meta: {
                title: "Terima FG (Scan Koli)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "573",
                browseRoute: "GudangValidasiTerimaStbj",
            },
        },
        {
            path: "/gudang/scan-muat",
            name: "GudangScanMuat",
            component: () => import("@/views/gudang/ScanMuatView.vue"),
            meta: {
                title: "Scan Muat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "574",
            },
        },
        {
            path: "/gudang/scan-muat/form/:nomor",
            name: "GudangScanMuatForm",
            component: () => import("@/views/gudang/ScanMuatFormView.vue"),
            meta: {
                title: "Scan Muat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "574",
                browseRoute: "GudangScanMuat",
            },
        },
        {
            path: "/gudang/koreksi-fg",
            name: "GudangKoreksiFg",
            component: () => import("@/views/gudang/KoreksiFgView.vue"),
            meta: {
                title: "Koreksi FG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "575",
            },
        },
        {
            path: "/gudang/koreksi-fg/form",
            name: "GudangKoreksiFgForm",
            component: () => import("@/views/gudang/KoreksiFgFormView.vue"),
            meta: {
                title: "Koreksi FG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "575",
                browseRoute: "GudangKoreksiFg",
            },
        },
        {
            path: "/gudang/koreksi-fg/form/:nomor",
            name: "GudangKoreksiFgFormEdit",
            component: () => import("@/views/gudang/KoreksiFgFormView.vue"),
            meta: {
                title: "Koreksi FG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "575",
                browseRoute: "GudangKoreksiFg",
            },
        },

        // ── Garmen ──────────────────────────────────────────────────────────
        {
            path: "/garmen/bahan-baku/minta-bahan",
            name: "GarmenMintaBahan",
            component: () => import("@/views/garmen/MintaBahanView.vue"),
            meta: {
                title: "Permintaan Bahan Baku",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "127",
            },
        },
        {
            path: "/garmen/bahan-baku/minta-bahan/form",
            name: "GarmenMintaBahanAdd",
            component: () => import("@/views/garmen/MintaBahanFormView.vue"),
            meta: {
                title: "Tambah Permintaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "127",
            },
        },
        {
            path: "/garmen/bahan-baku/minta-bahan/form/:nomor",
            name: "GarmenMintaBahanEdit",
            component: () => import("@/views/garmen/MintaBahanFormView.vue"),
            meta: {
                title: "Ubah Permintaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "127",
            },
        },
        {
            path: "/garmen/bahan-baku/minta-bahan/form-spanduk",
            name: "GarmenMintaBahanSpandukAdd",
            component: () =>
                import("@/views/garmen/MintaBahanSpandukFormView.vue"),
            meta: {
                title: "Tambah Permintaan Bahan Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "127",
            },
        },
        {
            path: "/garmen/bahan-baku/minta-bahan/form-spanduk/:nomor",
            name: "GarmenMintaBahanSpandukEdit",
            component: () =>
                import("@/views/garmen/MintaBahanSpandukFormView.vue"),
            meta: {
                title: "Ubah Permintaan Bahan Spanduk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "127",
            },
        },
        {
            path: "/garmen/bahan-baku/minta-bahan/print/:nomor",
            name: "GarmenMintaBahanPrint",
            component: () => import("@/views/garmen/MintaBahanPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Bahan",
                layout: "BlankLayout", // Wajib agar tidak ada navbar/sidebar saat diprint
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/realisasi-minta",
            name: "GarmenRealisasiBahan",
            component: () => import("@/views/garmen/RealisasiBahanView.vue"),
            meta: {
                title: "Realisasi Permintaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "108",
            },
        },
        {
            path: "/garmen/bahan-baku/realisasi-minta/form",
            name: "GarmenRealisasiBahanAdd",
            component: () =>
                import("@/views/garmen/RealisasiBahanFormView.vue"),
            meta: {
                title: "Tambah Realisasi Permintaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "108",
            },
        },
        {
            path: "/garmen/bahan-baku/realisasi-minta/form/:nomor",
            name: "GarmenRealisasiBahanEdit",
            component: () =>
                import("@/views/garmen/RealisasiBahanFormView.vue"),
            meta: {
                title: "Ubah Realisasi Permintaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "108",
            },
        },
        {
            path: "/garmen/bahan-baku/realisasi-minta/print/:nomor",
            name: "GarmenRealisasiBahanPrint",
            component: () =>
                import("@/views/garmen/RealisasiBahanPrintView.vue"),
            meta: {
                title: "Cetak Realisasi Permintaan",
                layout: "BlankLayout", // Penting: Gunakan layout kosong agar navbar tidak ikut terprint
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/retur-bahan",
            name: "GarmenReturBahan",
            component: () => import("@/views/garmen/ReturBahanView.vue"),
            meta: {
                title: "Retur Bahan Baku",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "110",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-bahan/tambah",
            name: "GarmenReturBahanCreate",
            component: () => import("@/views/garmen/ReturBahanFormView.vue"),
            meta: {
                title: "Buat Retur Bahan Baku",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "110",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-bahan/ubah/:nomor",
            name: "GarmenReturBahanEdit",
            component: () => import("@/views/garmen/ReturBahanFormView.vue"),
            meta: {
                title: "Ubah Retur Bahan Baku",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "110",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-bahan/print/:nomor",
            name: "GarmenReturBahanPrint",
            component: () => import("@/views/garmen/ReturBahanPrintView.vue"),
            meta: {
                title: "Cetak Retur Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/approve-retur",
            name: "GarmenApproveReturBahan",
            component: () => import("@/views/garmen/ApproveReturBahanView.vue"),
            meta: {
                title: "Approve Retur Bahan Baku",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "137",
            },
        },
        {
            path: "/garmen/bahan-baku/approve-retur/:nomor",
            name: "GarmenApproveReturBahanForm",
            component: () =>
                import("@/views/garmen/ApproveReturBahanFormView.vue"),
            meta: {
                title: "Form Approve Retur Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "137",
                browseRoute: "GarmenApproveReturBahan",
            },
        },
        {
            // Pintu satu menu: buka divisi terakhir, atau divisi pertama yang boleh dilihat.
            path: RUTE_PERMINTAAN,
            redirect: () => {
                const auth = useAuthStore();
                const boleh = DIVISI_PERMINTAAN.filter((d) =>
                    auth.can(d.menuId, "view"),
                );
                const terakhir = localStorage.getItem(KUNCI_DIVISI);
                const tujuan =
                    boleh.find((d) => d.to === terakhir) ??
                    boleh[0] ??
                    DIVISI_PERMINTAAN[0];
                return tujuan.to;
            },
        },
        {
            path: "/garmen/bahan-baku/permintaan-pembelian-bahan",
            name: "PermintaanPembelianBahanBrowse",
            component: () =>
                import("@/views/garmen/PermintaanPembelianBahanView.vue"),
            meta: {
                title: "Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "190",
            },
        },
        {
            path: "/garmen/bahan-baku/permintaan-pembelian-bahan/form",
            name: "PermintaanPembelianBahanCreate",
            component: () =>
                import("@/views/garmen/PermintaanPembelianBahanFormView.vue"),
            meta: {
                title: "Tambah Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "190",
                browseRoute: "PermintaanPembelianBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/permintaan-pembelian-bahan/form/:nomor",
            name: "PermintaanPembelianBahanEdit",
            component: () =>
                import("@/views/garmen/PermintaanPembelianBahanFormView.vue"),
            meta: {
                title: "Ubah Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "190",
                browseRoute: "PermintaanPembelianBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/permintaan-pembelian-bahan/print/:nomor",
            name: "PermintaanPembelianBahanPrint",
            component: () =>
                import("@/views/garmen/PermintaanPembelianBahanPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Pembelian Bahan",
                layout: "BlankLayout", // Wajib agar tidak ada navbar/sidebar saat diprint
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/koreksi-stok",
            name: "KoreksiStokBahanBrowse",
            component: () => import("@/views/garmen/KoreksiStokBahanView.vue"),
            meta: {
                title: "Koreksi Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "115",
            },
        },
        {
            path: "/garmen/bahan-baku/koreksi-stok/form",
            name: "KoreksiStokBahanCreate",
            component: () =>
                import("@/views/garmen/KoreksiStokBahanFormView.vue"),
            meta: {
                title: "Tambah Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "115",
                browseRoute: "KoreksiStokBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/koreksi-stok/form/:nomor",
            name: "KoreksiStokBahanEdit",
            component: () =>
                import("@/views/garmen/KoreksiStokBahanFormView.vue"),
            meta: {
                title: "Ubah Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "115",
                browseRoute: "KoreksiStokBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/koreksi-stok/print/:nomor",
            name: "KoreksiStokBahanPrint",
            component: () =>
                import("@/views/garmen/KoreksiStokBahanPrintView.vue"),
            meta: {
                title: "Cetak Koreksi Stok",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/qc-bahan",
            name: "QcBahanBrowse",
            component: () => import("@/views/garmen/QcBahanView.vue"),
            meta: {
                title: "Browse QC Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "186",
            },
        },
        {
            path: "/garmen/bahan-baku/qc-bahan/form",
            name: "QcBahanCreate",
            component: () => import("@/views/garmen/QcBahanFormView.vue"),
            meta: {
                title: "Tambah QC Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "186",
                browseRoute: "QcBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/qc-bahan/form/:nomor",
            name: "QcBahanEdit",
            component: () => import("@/views/garmen/QcBahanFormView.vue"),
            meta: {
                title: "Ubah QC Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "186",
                browseRoute: "QcBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/qc-bahan/print/:nomor",
            name: "QcBahanPrint",
            component: () => import("@/views/garmen/QcBahanPrintView.vue"),
            meta: {
                title: "Cetak QC Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/bpb-bahan",
            name: "BpbBahanBrowse",
            component: () => import("@/views/garmen/BpbBahanView.vue"),
            meta: {
                title: "Browse BPB Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "101",
            },
        },
        {
            path: "/garmen/bahan-baku/bpb-bahan/form",
            name: "BpbBahanCreate",
            component: () => import("@/views/garmen/BpbBahanFormView.vue"),
            meta: {
                title: "Tambah BPB Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "101",
                browseRoute: "BpbBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/bpb-bahan/form/:nomor",
            name: "BpbBahanEdit",
            component: () => import("@/views/garmen/BpbBahanFormView.vue"),
            meta: {
                title: "Ubah BPB Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "101",
                browseRoute: "BpbBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/bpb-bahan/print/:nomor",
            name: "BpbBahanPrint",
            component: () => import("@/views/garmen/BpbBahanPrintView.vue"),
            meta: {
                title: "Cetak BPB Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan",
            name: "ReturBeliBahanBrowse",
            component: () => import("@/views/garmen/ReturBeliBahanView.vue"),
            meta: {
                title: "Retur Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "55",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan/form",
            name: "ReturBeliBahanCreate",
            component: () =>
                import("@/views/garmen/ReturBeliBahanFormView.vue"),
            meta: {
                title: "Tambah Retur Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "55",
                browseRoute: "ReturBeliBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan/form/:nomor",
            name: "ReturBeliBahanEdit",
            component: () =>
                import("@/views/garmen/ReturBeliBahanFormView.vue"),
            meta: {
                title: "Ubah Retur Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "55",
                browseRoute: "ReturBeliBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan/qc/form",
            name: "ReturBeliBahanQcCreate",
            component: () =>
                import("@/views/garmen/ReturBeliBahanQcFormView.vue"),
            meta: {
                title: "Tambah Retur dari QC Reject",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "55",
                browseRoute: "ReturBeliBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan/qc/form/:nomor",
            name: "ReturBeliBahanQcEdit",
            component: () =>
                import("@/views/garmen/ReturBeliBahanQcFormView.vue"),
            meta: {
                title: "Ubah Retur dari QC Reject",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "55",
                browseRoute: "ReturBeliBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/retur-pembelian-bahan/print/:nomor",
            name: "ReturBeliBahanPrint",
            component: () =>
                import("@/views/garmen/ReturBeliBahanPrintView.vue"),
            meta: {
                title: "Cetak Retur Pembelian Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-baku/pembuatan-barcode-bahan",
            name: "PembuatanBarcodeBahanBrowse",
            component: () =>
                import("@/views/garmen/PembuatanBarcodeBahanView.vue"),
            meta: {
                title: "Pembuatan Barcode Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "135",
            },
        },
        {
            path: "/garmen/bahan-baku/pembuatan-barcode-bahan/form",
            name: "PembuatanBarcodeBahanCreate",
            component: () =>
                import("@/views/garmen/PembuatanBarcodeBahanFormView.vue"),
            meta: {
                title: "Tambah Pembuatan Barcode Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "135",
                browseRoute: "PembuatanBarcodeBahanBrowse",
            },
        },
        {
            path: "/garmen/bahan-baku/pembuatan-barcode-bahan/form/:nomor",
            name: "PembuatanBarcodeBahanEdit",
            component: () =>
                import("@/views/garmen/PembuatanBarcodeBahanFormView.vue"),
            meta: {
                title: "Ubah Pembuatan Barcode Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "135",
                browseRoute: "PembuatanBarcodeBahanBrowse",
            },
        },

        {
            path: "/garmen/bahan-jadi/cetak-barcode-kaosan",
            name: "CetakBarcodeKaosanBrowse",
            component: () =>
                import("@/views/garmen/CetakBarcodeKaosanView.vue"),
            meta: {
                title: "Cetak Barcode Kaosan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "130",
            },
        },
        {
            path: "/garmen/bahan-jadi/cetak-barcode-kaosan/create",
            name: "CetakBarcodeKaosanFormCreate",
            component: () =>
                import("@/views/garmen/CetakBarcodeKaosanFormView.vue"),
            meta: {
                title: "Tambah Barcode Kaosan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "130",
                browseRoute: "CetakBarcodeKaosanBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/cetak-barcode-kaosan/edit/:nomor",
            name: "CetakBarcodeKaosanFormEdit",
            component: () =>
                import("@/views/garmen/CetakBarcodeKaosanFormView.vue"),
            meta: {
                title: "Ubah Barcode Kaosan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "130",
                browseRoute: "CetakBarcodeKaosanBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/cetak-barcode-koli",
            name: "CetakBarcodeKoliBrowse",
            component: () => import("@/views/garmen/CetakBarcodeKoliView.vue"),
            meta: {
                title: "Cetak Barcode Koli",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "188",
            },
        },
        {
            path: "/garmen/bahan-jadi/cetak-barcode-koli/detail/:nomor",
            name: "CetakBarcodeKoliFormDetail",
            component: () =>
                import("@/views/garmen/CetakBarcodeKoliFormView.vue"),
            meta: {
                title: "Detail Barcode Koli",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "188",
                browseRoute: "CetakBarcodeKoliBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/stbj",
            name: "StbjBrowse",
            component: () => import("@/views/garmen/StbjView.vue"),
            meta: {
                title: "Surat Terima Bahan Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
            },
        },
        {
            path: "/garmen/bahan-jadi/stbj/create/:gudang/:gudangNama",
            name: "StbjFormCreate",
            component: () => import("@/views/garmen/StbjFormView.vue"),
            meta: {
                title: "Tambah STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
                browseRoute: "StbjBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/stbj/edit/:nomor",
            name: "StbjFormEdit",
            component: () => import("@/views/garmen/StbjFormView.vue"),
            meta: {
                title: "Ubah STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "105",
                browseRoute: "StbjBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/stbj/print",
            name: "StbjPrint",
            component: () => import("@/views/garmen/StbjPrintView.vue"),
            meta: {
                title: "Cetak STBJ",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },

        {
            path: "/garmen/bahan-jadi/cetak-bkbj",
            name: "CetakBkbjBrowse",
            component: () => import("@/views/garmen/CetakBkbjView.vue"),
            meta: {
                title: "Cetak Bukti Keluar Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "143",
            },
        },
        {
            path: "/garmen/bahan-jadi/cetak-bkbj/print",
            name: "CetakBkbjPrint",
            component: () => import("@/views/garmen/CetakBkbjPrintView.vue"),
            meta: {
                title: "Cetak BKBJ",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/bahan-jadi/koreksi-stok",
            name: "KoreksiStokBarangJadiBrowse",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangJadiView.vue"),
            meta: {
                title: "Koreksi Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "114",
            },
        },
        {
            path: "/garmen/bahan-jadi/koreksi-stok/create",
            name: "KoreksiStokBarangJadiFormCreate",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangJadiFormView.vue"),
            meta: {
                title: "Tambah Koreksi Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "114",
                browseRoute: "KoreksiStokBarangJadiBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/koreksi-stok/edit/:nomor",
            name: "KoreksiStokBarangJadiFormEdit",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangJadiFormView.vue"),
            meta: {
                title: "Ubah Koreksi Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "114",
                browseRoute: "KoreksiStokBarangJadiBrowse",
            },
        },
        {
            path: "/garmen/bahan-jadi/koreksi-stok/print/:nomor",
            name: "KoreksiStokBarangJadiPrint",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangJadiPrintView.vue"),
            meta: {
                title: "Cetak Koreksi Stok Barang Jadi",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/mka",
            name: "GarmenMkaBrowse",
            component: () => import("@/views/garmen/MkaView.vue"),
            meta: {
                title: "MKA",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "57",
            },
        },
        {
            path: "/garmen/mka/create",
            name: "GarmenMkaCreate",
            component: () => import("@/views/garmen/MkaFormView.vue"),
            meta: {
                title: "Buat MKA",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "57",
                browseRoute: "GarmenMkaBrowse",
            },
        },
        {
            path: "/garmen/mka/edit/:nomor",
            name: "GarmenMkaEdit",
            component: () => import("@/views/garmen/MkaFormView.vue"),
            meta: {
                title: "Ubah MKA",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "57",
                browseRoute: "GarmenMkaBrowse",
            },
        },
        {
            path: "/garmen/mka/print/:nomor",
            name: "GarmenMkaPrint",
            component: () => import("@/views/garmen/MkaPrintView.vue"),
            meta: {
                title: "Cetak MKA",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/permintaan",
            name: "GarmenPermintaanBarang",
            component: () => import("@/views/garmen/MintaBarangView.vue"),
            meta: {
                title: "Permintaan Barang Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "60",
            },
        },
        {
            path: "/garmen/barang/permintaan/form/baru/:jenis",
            name: "GarmenPermintaanBarangCreate",
            component: () => import("@/views/garmen/MintaBarangFormView.vue"),
            meta: {
                title: "Buat Permintaan Barang Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "60",
                browseRoute: "GarmenPermintaanBarang",
            },
        },
        {
            path: "/garmen/barang/permintaan/form/:nomor",
            name: "GarmenPermintaanBarangEdit",
            component: () => import("@/views/garmen/MintaBarangFormView.vue"),
            meta: {
                title: "Ubah Permintaan Barang Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "60",
                browseRoute: "GarmenPermintaanBarang",
            },
        },
        {
            path: "/garmen/barang/permintaan/print/:nomor",
            name: "MintaBarangPrint",
            component: () => import("@/views/garmen/MintaBarangPrintView.vue"),
            meta: { requiresAuth: true, layout: "BlankLayout" },
        },
        {
            path: "/garmen/barang/realisasi",
            name: "GarmenRealisasiBarang",
            component: () => import("@/views/garmen/RealisasiBarangView.vue"),
            meta: {
                title: "Realisasi Permintaan Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "62",
            },
        },
        {
            path: "/garmen/barang/realisasi/form/baru/:jenis",
            name: "GarmenRealisasiBarangCreate",
            component: () =>
                import("@/views/garmen/RealisasiBarangFormView.vue"),
            meta: {
                title: "Tambah Realisasi Permintaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "62",
                browseRoute: "GarmenRealisasiBarang",
            },
        },
        {
            path: "/garmen/barang/realisasi/form/:nomor",
            name: "GarmenRealisasiBarangEdit",
            component: () =>
                import("@/views/garmen/RealisasiBarangFormView.vue"),
            meta: {
                title: "Ubah Realisasi Permintaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "62",
                browseRoute: "GarmenRealisasiBarang",
            },
        },
        {
            path: "/garmen/barang/realisasi/print/:nomor",
            name: "GarmenRealisasiBarangPrint",
            component: () =>
                import("@/views/garmen/RealisasiBarangPrintView.vue"),
            meta: {
                title: "Cetak Realisasi Permintaan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/retur-barang",
            name: "GarmenReturBarang",
            component: () => import("@/views/garmen/ReturBarangView.vue"),
            meta: {
                title: "Retur Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "61",
            },
        },
        {
            path: "/garmen/barang/retur-barang/form/create/:jenis",
            name: "GarmenReturBarangCreate",
            component: () => import("@/views/garmen/ReturBarangFormView.vue"),
            meta: {
                title: "Tambah Retur Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "61",
                browseRoute: "GarmenReturBarang",
            },
        },
        {
            path: "/garmen/barang/retur-barang/form/:nomor",
            name: "GarmenReturBarangEdit",
            component: () => import("@/views/garmen/ReturBarangFormView.vue"),
            meta: {
                title: "Ubah Retur Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "61",
                browseRoute: "GarmenReturBarang",
            },
        },
        {
            path: "/garmen/barang/retur-barang/print/:nomor",
            name: "GarmenReturBarangPrint",
            component: () => import("@/views/garmen/ReturBarangPrintView.vue"),
            meta: {
                title: "Cetak Retur Barang",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/approve-retur-barang",
            name: "GarmenApproveReturBarang",
            component: () =>
                import("@/views/garmen/ApproveReturBarangView.vue"),
            meta: {
                title: "Approve Retur Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "63",
            },
        },
        {
            path: "/garmen/barang/koreksi-stok",
            name: "GarmenKoreksiStokBarang",
            component: () => import("@/views/garmen/KoreksiStokBarangView.vue"),
            meta: {
                title: "Koreksi Stok Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "64",
            },
        },
        {
            path: "/garmen/barang/koreksi-stok/form/create/:jenis",
            name: "GarmenKoreksiStokBarangCreate",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangFormView.vue"),
            meta: {
                title: "Tambah Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "64",
                browseRoute: "GarmenKoreksiStokBarang",
            },
        },
        {
            path: "/garmen/barang/koreksi-stok/form/:nomor",
            name: "GarmenKoreksiStokBarangEdit",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangFormView.vue"),
            meta: {
                title: "Ubah Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "64",
                browseRoute: "GarmenKoreksiStokBarang",
            },
        },
        {
            path: "/garmen/barang/koreksi-stok/print/:nomor",
            name: "GarmenKoreksiStokBarangPrint",
            component: () =>
                import("@/views/garmen/KoreksiStokBarangPrintView.vue"),
            meta: {
                title: "Cetak Koreksi Stok",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/permintaan-pembelian",
            name: "PermintaanPembelianGarmen",
            component: () =>
                import("@/views/garmen/PermintaanPembelianView.vue"),
            meta: {
                title: "Permintaan Pembelian Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "65",
            },
        },
        {
            path: "/garmen/barang/permintaan-pembelian/create/:jenis",
            name: "PermintaanPembelianFormCreate",
            component: () =>
                import("@/views/garmen/PermintaanPembelianFormView.vue"),
            meta: {
                title: "Tambah Permintaan Pembelian",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "65",
                browseRoute: "PermintaanPembelianGarmen",
            },
        },
        {
            path: "/garmen/barang/permintaan-pembelian/edit/:nomor",
            name: "PermintaanPembelianFormEdit",
            component: () =>
                import("@/views/garmen/PermintaanPembelianFormView.vue"),
            meta: {
                title: "Ubah Permintaan Pembelian",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "65",
                browseRoute: "PermintaanPembelianGarmen",
            },
        },
        {
            path: "/garmen/barang/permintaan-pembelian/print/:nomor",
            name: "PermintaanPembelianPrint",
            component: () =>
                import("@/views/garmen/PermintaanPembelianPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Pembelian",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/mutasi-out",
            name: "MutasiOutGarmenBrowse",
            component: () => import("@/views/garmen/MutasiOutBarangView.vue"),
            meta: {
                title: "Mutasi Out Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "70",
            },
        },
        {
            path: "/garmen/barang/mutasi-out/create/:jenis",
            name: "MutasiOutGarmenFormCreate",
            component: () =>
                import("@/views/garmen/MutasiOutBarangFormView.vue"),
            meta: {
                title: "Tambah Mutasi Out",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "70",
                browseRoute: "MutasiOutGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/mutasi-out/edit/:nomor",
            name: "MutasiOutGarmenFormEdit",
            component: () =>
                import("@/views/garmen/MutasiOutBarangFormView.vue"),
            meta: {
                title: "Ubah Mutasi Out",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "70",
                browseRoute: "MutasiOutGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/mutasi-out/print/:nomor",
            name: "MutasiOutGarmenPrint",
            component: () =>
                import("@/views/garmen/MutasiOutBarangPrintView.vue"),
            meta: {
                title: "Cetak Mutasi Out Garmen",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/mutasi-in",
            name: "MutasiInGarmenBrowse",
            component: () => import("@/views/garmen/MutasiInBarangView.vue"),
            meta: {
                title: "Mutasi In Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "69",
            },
        },
        {
            path: "/garmen/barang/po-nonbahan",
            name: "PoNonBahanGarmenBrowse",
            component: () => import("@/views/garmen/PoNonBahanView.vue"),
            meta: {
                title: "PO Non Bahan Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "66",
            },
        },
        {
            path: "/garmen/barang/po-nonbahan/create/:jenis",
            name: "PoNonBahanGarmenFormCreate",
            component: () => import("@/views/garmen/PoNonBahanFormView.vue"),
            meta: {
                title: "Tambah PO Non Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "66",
                browseRoute: "PoNonBahanGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/po-nonbahan/edit/:nomor",
            name: "PoNonBahanGarmenFormEdit",
            component: () => import("@/views/garmen/PoNonBahanFormView.vue"),
            meta: {
                title: "Ubah PO Non Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "66",
                browseRoute: "PoNonBahanGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/po-nonbahan/print/:nomor",
            name: "PoNonBahanGarmenPrint",
            component: () => import("@/views/garmen/PoNonBahanPrintView.vue"),
            meta: {
                title: "Cetak PO Non Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/barang/bpb-nonbahan",
            name: "BpbNonBahanGarmenBrowse",
            component: () => import("@/views/garmen/BpbNonBahanView.vue"),
            meta: {
                title: "BPB Non Bahan Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "67",
            },
        },
        {
            path: "/garmen/barang/bpb-nonbahan/create/:jenis",
            name: "BpbNonBahanGarmenFormCreate",
            component: () => import("@/views/garmen/BpbNonBahanFormView.vue"),
            meta: {
                title: "Tambah BPB Non Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "67",
                browseRoute: "BpbNonBahanGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/bpb-nonbahan/edit/:nomor",
            name: "BpbNonBahanGarmenFormEdit",
            component: () => import("@/views/garmen/BpbNonBahanFormView.vue"),
            meta: {
                title: "Ubah BPB Non Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "67",
                browseRoute: "BpbNonBahanGarmenBrowse",
            },
        },
        {
            path: "/garmen/barang/retur-pembelian",
            name: "GarmenReturPembelianBarang",
            component: () =>
                import("@/views/garmen/ReturPembelianBarangView.vue"),
            meta: {
                title: "Retur Pembelian Garmen",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "68",
            },
        },
        {
            path: "/garmen/barang/retur-pembelian/form/create/:jenis",
            name: "GarmenReturPembelianBarangCreate",
            component: () =>
                import("@/views/garmen/ReturPembelianBarangFormView.vue"),
            meta: {
                title: "Tambah Retur Pembelian",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "68",
                browseRoute: "GarmenReturPembelianBarang",
            },
        },
        {
            path: "/garmen/barang/retur-pembelian/form/:nomor",
            name: "GarmenReturPembelianBarangEdit",
            component: () =>
                import("@/views/garmen/ReturPembelianBarangFormView.vue"),
            meta: {
                title: "Ubah Retur Pembelian",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "68",
                browseRoute: "GarmenReturPembelianBarang",
            },
        },
        {
            path: "/garmen/barang/retur-pembelian/print/:nomor",
            name: "GarmenReturPembelianBarangPrint",
            component: () =>
                import("@/views/garmen/ReturPembelianBarangPrintView.vue"),
            meta: {
                title: "Cetak Retur Pembelian",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/spk-gudang",
            name: "GarmenSpkGudangBrowse",
            component: () => import("@/views/garmen/SpkGudangView.vue"),
            meta: {
                title: "SPK Gudang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "79",
            },
        },
        {
            path: "/garmen/spk-gudang/create",
            name: "GarmenSpkGudangCreate",
            component: () => import("@/views/garmen/SpkGudangFormView.vue"),
            meta: {
                title: "Buat SPK Gudang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "79",
                browseRoute: "GarmenSpkGudangBrowse",
            },
        },
        {
            path: "/garmen/spk-gudang/edit/:nomor",
            name: "GarmenSpkGudangEdit",
            component: () => import("@/views/garmen/SpkGudangFormView.vue"),
            meta: {
                title: "Ubah SPK Gudang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "79",
                browseRoute: "GarmenSpkGudangBrowse",
            },
        },
        {
            path: "/garmen/spk-gudang/print/:nomor",
            name: "GarmenSpkGudangPrint",
            component: () => import("@/views/garmen/SpkGudangPrintView.vue"),
            meta: {
                title: "Cetak SPK Gudang",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/maklon/makloon-barang",
            alias: [
                "/garmen/makloon/makloon-barang",
                "/garmen/maklon/maklon-barang",
                "/garmen/makloon/maklon-barang",
            ],
            name: "MaklonBarangBrowse",
            component: () => import("@/views/garmen/MaklonBarangView.vue"),
            meta: {
                title: "Maklon Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "181",
                altMenuIds: ["5516"],
            },
        },
        {
            path: "/garmen/maklon/makloon-barang/create",
            alias: [
                "/garmen/makloon/makloon-barang/create",
                "/garmen/maklon/maklon-barang/create",
                "/garmen/makloon/maklon-barang/create",
            ],
            name: "MaklonBarangCreate",
            component: () => import("@/views/garmen/MaklonBarangFormView.vue"),
            meta: {
                title: "Buat Maklon Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "181",
                altMenuIds: ["5516"],
                browseRoute: "MaklonBarangBrowse",
            },
        },
        {
            path: "/garmen/maklon/makloon-barang/edit/:nomor",
            alias: [
                "/garmen/makloon/makloon-barang/edit/:nomor",
                "/garmen/maklon/maklon-barang/edit/:nomor",
                "/garmen/makloon/maklon-barang/edit/:nomor",
            ],
            name: "MaklonBarangEdit",
            component: () => import("@/views/garmen/MaklonBarangFormView.vue"),
            meta: {
                title: "Ubah Maklon Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "181",
                altMenuIds: ["5516"],
                browseRoute: "MaklonBarangBrowse",
            },
        },
        {
            path: "/garmen/maklon/makloon-barang/print-gabungan/:nomor/:sjkNomor",
            alias: "/garmen/makloon/makloon-barang/print-gabungan/:nomor/:sjkNomor",
            name: "MaklonGabunganPrint",
            component: () =>
                import("@/views/garmen/MaklonGabunganPrintView.vue"),
            meta: {
                title: "Cetak Maklon Barang",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/maklon/makloon-barang/print/:nomor",
            alias: "/garmen/makloon/makloon-barang/print/:nomor",
            name: "MaklonBarangPrint",
            component: () => import("@/views/garmen/MaklonBarangPrintView.vue"),
            meta: {
                title: "Cetak Maklon Barang",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/maklon/sj-keluar/print/:sjkNomor",
            alias: "/garmen/makloon/sj-keluar/print/:sjkNomor",
            name: "MaklonSjKeluarPrint",
            component: () =>
                import("@/views/garmen/MaklonSjKeluarPrintView.vue"),
            meta: {
                title: "Cetak SJ Maklon",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/makloon/sj-hasil-makloon",
            alias: [
                "/garmen/maklon/sj-hasil-makloon",
                "/garmen/maklon/sj-hasil-maklon",
                "/garmen/makloon/sj-hasil-maklon",
            ],
            name: "SjHasilMakloonBrowse",
            component: () => import("@/views/garmen/SjHasilMakloonView.vue"),
            meta: {
                title: "SJ Hasil Maklon",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "182",
                altMenuIds: ["5517"],
            },
        },
        {
            path: "/garmen/makloon/sj-hasil-makloon/create",
            alias: [
                "/garmen/maklon/sj-hasil-makloon/create",
                "/garmen/maklon/sj-hasil-maklon/create",
                "/garmen/makloon/sj-hasil-maklon/create",
            ],
            name: "SjHasilMakloonCreate",
            component: () =>
                import("@/views/garmen/SjHasilMakloonFormView.vue"),
            meta: {
                title: "Buat SJ Hasil Maklon",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "182",
                altMenuIds: ["5517"],
            },
        },
        {
            path: "/garmen/makloon/sj-hasil-makloon/print/:nomor",
            alias: [
                "/garmen/maklon/sj-hasil-makloon/print/:nomor",
                "/garmen/maklon/sj-hasil-maklon/print/:nomor",
                "/garmen/makloon/sj-hasil-maklon/print/:nomor",
            ],
            name: "SjHasilMakloonPrint",
            component: () =>
                import("@/views/garmen/SjHasilMakloonPrintView.vue"),
            meta: {
                title: "Cetak SJ Hasil Maklon",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/permintaan-marker",
            name: "PermintaanMarkerBrowse",
            component: () => import("@/views/garmen/PermintaanMarkerView.vue"),
            meta: {
                title: "Permintaan Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "189",
            },
        },
        {
            path: "/garmen/permintaan-marker/create",
            name: "PermintaanMarkerCreate",
            component: () =>
                import("@/views/garmen/PermintaanMarkerFormView.vue"),
            meta: {
                title: "Tambah Permintaan Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "189",
                browseRoute: "PermintaanMarkerBrowse",
            },
        },
        {
            path: "/garmen/permintaan-marker/edit/:nomor",
            name: "PermintaanMarkerEdit",
            component: () =>
                import("@/views/garmen/PermintaanMarkerFormView.vue"),
            meta: {
                title: "Ubah Permintaan Marker",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "189",
                browseRoute: "PermintaanMarkerBrowse",
            },
        },
        {
            path: "/garmen/permintaan-marker/print/:nomor",
            name: "PermintaanMarkerPrint",
            component: () =>
                import("@/views/garmen/PermintaanMarkerPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Marker",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-jasa",
            name: "PoJasaBrowse",
            component: () => import("@/views/garmen/PoJasaView.vue"),
            meta: {
                title: "PO Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
            },
        },
        {
            path: "/garmen/po-jasa/create",
            name: "PoJasaFormCreate",
            component: () => import("@/views/garmen/PoJasaFormView.vue"),
            meta: {
                title: "Tambah PO Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaBrowse",
            },
        },
        {
            path: "/garmen/po-jasa/edit/:nomor",
            name: "PoJasaFormEdit",
            component: () => import("@/views/garmen/PoJasaFormView.vue"),
            meta: {
                title: "Ubah PO Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaBrowse",
            },
        },
        {
            path: "/garmen/po-jasa/print/:nomor",
            name: "PoJasaPrint",
            component: () => import("@/views/garmen/PoJasaPrintView.vue"),
            meta: {
                title: "Cetak PO Jasa",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-jasa/print-sj/:nomor",
            name: "PoJasaPrintSJ",
            component: () => import("@/views/garmen/PoJasaPrintSjView.vue"),
            meta: {
                title: "Cetak SJ PO Jasa",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/approve-po-jasa",
            name: "ApprovePOJasa",
            component: () => import("@/views/garmen/ApprovePoJasaView.vue"),
            meta: {
                title: "Approve PO Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "113",
            },
        },
        {
            path: "/garmen/bpb-jasa",
            name: "BpbJasaBrowse",
            component: () => import("@/views/garmen/BpbJasaView.vue"),
            meta: {
                title: "BPB Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "104",
            },
        },
        {
            path: "/garmen/bpb-jasa/create",
            name: "BpbJasaFormCreate",
            component: () => import("@/views/garmen/BpbJasaFormView.vue"),
            meta: {
                title: "Tambah BPB Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "104",
                browseRoute: "BpbJasaBrowse",
            },
        },
        {
            path: "/garmen/bpb-jasa/edit/:nomor",
            name: "BpbJasaFormEdit",
            component: () => import("@/views/garmen/BpbJasaFormView.vue"),
            meta: {
                title: "Ubah BPB Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "104",
                browseRoute: "BpbJasaBrowse",
            },
        },
        {
            path: "/garmen/bpb-jasa/print",
            name: "BpbJasaPrint",
            component: () => import("@/views/garmen/BpbJasaPrintView.vue"),
            meta: {
                title: "Cetak BPB Jasa",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },

        {
            path: "/garmen/po-internal-map",
            name: "PoInternalMapBrowse",
            component: () => import("@/views/garmen/PoInternalMapView.vue"),
            meta: {
                title: "PO Internal MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "138",
            },
        },
        {
            path: "/garmen/po-internal-map/create",
            name: "PoInternalMapFormCreate",
            component: () => import("@/views/garmen/PoInternalMapFormView.vue"),
            meta: {
                title: "Tambah PO Internal MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "138",
            },
        },
        {
            path: "/garmen/po-internal-map/edit/:nomor",
            name: "PoInternalMapFormEdit",
            component: () => import("@/views/garmen/PoInternalMapFormView.vue"),
            meta: {
                title: "Edit PO Internal MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "138",
            },
        },
        {
            path: "/garmen/po-internal-map/print/:nomor",
            name: "PoInternalMapPrint",
            component: () =>
                import("@/views/garmen/PoInternalMapPrintView.vue"),
            meta: {
                title: "Cetak PO Internal MAP",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-internal-map/surat-jalan",
            name: "PoInternalMapSjBrowse",
            component: () => import("@/views/garmen/PoInternalMapSjView.vue"),
            meta: {
                title: "Surat Jalan PO Internal MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "139",
            },
        },
        {
            path: "/garmen/po-internal-map/surat-jalan/create",
            name: "PoInternalMapSjFormCreate",
            component: () =>
                import("@/views/garmen/PoInternalMapSjFormView.vue"),
            meta: {
                title: "Tambah Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "139",
                browseRoute: "PoInternalMapSjBrowse",
            },
        },
        {
            path: "/garmen/po-internal-map/surat-jalan/edit/:nomor",
            name: "PoInternalMapSjFormEdit",
            component: () =>
                import("@/views/garmen/PoInternalMapSjFormView.vue"),
            meta: {
                title: "Ubah Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "139",
                browseRoute: "PoInternalMapSjBrowse",
            },
        },
        {
            path: "/garmen/po-internal-map/surat-jalan/print/:nomor",
            name: "PoInternalMapSjPrint",
            component: () =>
                import("@/views/garmen/PoInternalMapSjPrintView.vue"),
            meta: {
                title: "Cetak SJ MAP",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-internal-map/approve",
            name: "PoInternalMapApprove",
            component: () =>
                import("@/views/garmen/PoInternalMapApproveView.vue"),
            meta: {
                title: "Approval Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "140",
            },
        },
        {
            path: "/garmen/po-internal-spk/po-internal",
            name: "PoInternalSpkBrowse",
            component: () => import("@/views/garmen/PoInternalSpkView.vue"),
            meta: {
                title: "PO Internal SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "124",
            },
        },
        {
            path: "/garmen/po-internal-spk/po-internal/create",
            name: "PoInternalSpkCreate",
            component: () => import("@/views/garmen/PoInternalSpkFormView.vue"),
            meta: {
                title: "Tambah PO Internal SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "124",
            },
        },
        {
            path: "/garmen/po-internal-spk/po-internal/form/:nomor",
            name: "PoInternalSpkEdit",
            component: () => import("@/views/garmen/PoInternalSpkFormView.vue"),
            meta: {
                title: "Ubah PO Internal SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "124",
            },
        },
        {
            path: "/garmen/po-internal-spk/po-internal/print/:nomor",
            name: "PoInternalSpkPrint",
            component: () =>
                import("@/views/garmen/PoInternalSpkPrintView.vue"),
            meta: {
                title: "Cetak PO Internal SPK",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-internal-spk/sj-po-internal",
            name: "SjPoInternalSpkBrowse",
            component: () => import("@/views/garmen/SjPoInternalSpkView.vue"),
            meta: {
                title: "Surat Jalan PO Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "125",
            },
        },
        {
            path: "/garmen/po-internal-spk/sj-po-internal/form",
            name: "SjPoInternalSpkCreate",
            component: () =>
                import("@/views/garmen/SjPoInternalSpkFormView.vue"),
            meta: {
                title: "Tambah Surat Jalan PO Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "125",
            },
        },
        {
            path: "/garmen/po-internal-spk/sj-po-internal/form/:nomor",
            name: "SjPoInternalSpkEdit",
            component: () =>
                import("@/views/garmen/SjPoInternalSpkFormView.vue"),
            meta: {
                title: "Ubah Surat Jalan PO Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "125",
            },
        },
        {
            path: "/garmen/po-internal-spk/sj-po-internal/print/:nomor",
            name: "SjPoInternalSpkPrint",
            component: () =>
                import("@/views/garmen/SjPoInternalSpkPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan PO Internal",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-internal-spk/approve-sj",
            name: "ApprovePoInternalSpkBrowse",
            component: () =>
                import("@/views/garmen/ApprovePoInternalSpkView.vue"),
            meta: {
                title: "Approval Surat Jalan PO Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "126",
            },
        },
        {
            path: "/garmen/planning-per-spk/input-planning",
            name: "InputPlanningSpkBrowse",
            component: () => import("@/views/garmen/InputPlanningSpkView.vue"),
            meta: {
                title: "Input Planning per SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "80",
            },
        },
        {
            path: "/garmen/planning-per-spk/input-planning/form/:nomor",
            name: "InputPlanningSpkForm",
            component: () =>
                import("@/views/garmen/InputPlanningSpkFormView.vue"),
            meta: {
                title: "Input Planning SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "80",
            },
        },
        {
            path: "/garmen/planning-per-spk/planning-per-tgl",
            name: "PlanningPerTanggalBrowse",
            component: () =>
                import("@/views/garmen/PlanningPerTanggalView.vue"),
            meta: {
                title: "Planning per Tanggal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "81",
            },
        },
        {
            path: "/garmen/planning-per-spk/plan-vs-realisasi",
            name: "PlanSpkVsRealisasiBrowse",
            component: () =>
                import("@/views/garmen/PlanSpkVsRealisasiView.vue"),
            meta: {
                title: "Planning SPK vs Realisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "82",
            },
        },

        {
            path: "/garmen/mutasi-produksi",
            name: "MutasiProduksiBrowse",
            component: () => import("@/views/garmen/MutasiProduksiView.vue"),
            meta: {
                title: "Mutasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "109",
            },
        },
        {
            path: "/garmen/mutasi-produksi/create",
            name: "MutasiProduksiCreate",
            component: () =>
                import("@/views/garmen/MutasiProduksiFormView.vue"),
            meta: {
                title: "Tambah Mutasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "109",
            },
        },
        {
            path: "/garmen/mutasi-produksi/edit/:nomor",
            name: "MutasiProduksiEdit",
            component: () =>
                import("@/views/garmen/MutasiProduksiFormView.vue"),
            meta: {
                title: "Ubah Mutasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "109",
            },
        },
        {
            path: "/garmen/mutasi-produksi/print",
            name: "MutasiProduksiPrint",
            component: () =>
                import("@/views/garmen/MutasiProduksiPrintView.vue"),
            meta: {
                title: "Cetak Mutasi Produksi",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/pemakaian-obat",
            name: "PemakaianObatBrowse",
            component: () => import("@/views/garmen/PemakaianObatView.vue"),
            meta: {
                title: "Pemakaian Obat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "120",
            },
        },
        {
            path: "/garmen/pemakaian-obat/create",
            name: "PemakaianObatFormCreate",
            component: () => import("@/views/garmen/PemakaianObatFormView.vue"),
            meta: {
                title: "Pemakaian Obat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "120",
                browseRoute: "PemakaianObatBrowse",
            },
        },
        {
            path: "/garmen/pemakaian-obat/edit/:nomor",
            name: "PemakaianObatFormEdit",
            component: () => import("@/views/garmen/PemakaianObatFormView.vue"),
            meta: {
                title: "Ubah Pemakaian Obat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "120",
                browseRoute: "PemakaianObatBrowse",
            },
        },
        {
            path: "/garmen/pemakaian-obat/print/:nomor",
            name: "PemakaianObatPrint",
            component: () =>
                import("@/views/garmen/PemakaianObatPrintView.vue"),
            meta: {
                title: "Cetak Pemakaian Obat",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/po-paperprint",
            name: "PoPaperprintBrowse",
            component: () => import("@/views/garmen/PoPaperprintView.vue"),
            meta: {
                title: "PO Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "103",
            },
        },
        {
            path: "/garmen/po-paperprint/create",
            name: "PoPaperprintFormCreate",
            component: () => import("@/views/garmen/PoPaperprintFormView.vue"),
            meta: {
                title: "PO Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "103",
                browseRoute: "PoPaperprintBrowse",
            },
        },
        {
            path: "/garmen/po-paperprint/edit/:nomor",
            name: "PoPaperprintFormEdit",
            component: () => import("@/views/garmen/PoPaperprintFormView.vue"),
            meta: {
                title: "Ubah PO Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "103",
                browseRoute: "PoPaperprintBrowse",
            },
        },
        {
            path: "/garmen/po-paperprint/print/:nomor",
            name: "PoPaperprintPrint",
            component: () => import("@/views/garmen/PoPaperprintPrintView.vue"),
            meta: {
                title: "Cetak PO Paperprint",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/garmen/dtf/so-dtf",
            name: "SoDtfBrowse",
            component: () => import("@/views/garmen/SoDtfView.vue"),
            meta: {
                title: "SO DTF/DTG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "128",
            },
        },
        {
            path: "/garmen/dtf/lhk-so-dtf",
            name: "LhkSoDtfBrowse",
            component: () => import("@/views/garmen/LhkSoDtfView.vue"),
            meta: {
                title: "LHK SO DTF/DTG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "123",
            },
        },
        {
            path: "/garmen/dtf/lhk-so-dtf/form",
            name: "LhkSoDtfForm",
            component: () => import("@/views/garmen/LhkSoDtfFormView.vue"),
            meta: {
                title: "Form LHK SO DTF/DTG",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "123",
                browseRoute: "LhkSoDtfBrowse",
            },
        },
        {
            path: "/garmen/po-dtf",
            name: "PoDtfBrowse",
            component: () => import("@/views/garmen/PoDtfView.vue"),
            meta: {
                title: "PO DTF",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "141",
            },
        },
        {
            path: "/garmen/po-dtf/create",
            name: "PoDtfFormCreate",
            component: () => import("@/views/garmen/PoDtfFormView.vue"),
            meta: {
                title: "PO DTF",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "141",
                browseRoute: "PoDtfBrowse",
            },
        },
        {
            path: "/garmen/po-dtf/edit/:nomor",
            name: "PoDtfFormEdit",
            component: () => import("@/views/garmen/PoDtfFormView.vue"),
            meta: {
                title: "Ubah PO DTF",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "141",
                browseRoute: "PoDtfBrowse",
            },
        },
        {
            path: "/garmen/po-dtf/print/:nomor",
            name: "PoDtfPrint",
            component: () => import("@/views/garmen/PoDtfPrintView.vue"),
            meta: {
                title: "Cetak PO DTF",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },

        {
            path: "/garmen/lhk-pola",
            name: "LhkPolaBrowse",
            component: () => import("@/views/garmen/LhkPolaView.vue"),
            meta: {
                title: "LHK Pola",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "174",
            },
        },
        {
            path: "/garmen/lhk-pola/create",
            name: "LhkPolaCreate",
            component: () => import("@/views/garmen/LhkPolaFormView.vue"),
            meta: {
                title: "Buat LHK Pola",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "174",
                browseRoute: "LhkPolaBrowse",
            },
        },
        {
            path: "/garmen/lhk-pola/edit/:nomor",
            name: "LhkPolaEdit",
            component: () => import("@/views/garmen/LhkPolaFormView.vue"),
            meta: {
                title: "Ubah LHK Pola",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "174",
                browseRoute: "LhkPolaBrowse",
            },
        },

        // ── MMT > Daftar ─────────────────────────────────────────────────────
        {
            path: "/mmt/daftar/bahan",
            name: "MasterBahanMmtBrowse",
            component: () =>
                import("@/views/mmt/daftar/MasterBahanMmtView.vue"),
            meta: {
                title: "Master Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5501",
            },
        },
        {
            path: "/mmt/daftar/bahan/create",
            name: "MasterBahanMmtCreate",
            component: () =>
                import("@/views/mmt/daftar/MasterBahanMmtFormView.vue"),
            meta: {
                title: "Tambah Master Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5501",
                browseRoute: "MasterBahanMmtBrowse",
            },
        },
        {
            path: "/mmt/daftar/bahan/edit/:kode",
            name: "MasterBahanMmtEdit",
            component: () =>
                import("@/views/mmt/daftar/MasterBahanMmtFormView.vue"),
            meta: {
                title: "Ubah Master Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5501",
                browseRoute: "MasterBahanMmtBrowse",
            },
        },
        {
            path: "/mmt/daftar/operator",
            name: "OperatorMmtBrowse",
            component: () => import("@/views/mmt/daftar/OperatorMmtView.vue"),
            meta: {
                title: "Operator MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5502",
            },
        },
        {
            path: "/mmt/daftar/operator/create",
            name: "OperatorMmtCreate",
            component: () =>
                import("@/views/mmt/daftar/OperatorMmtFormView.vue"),
            meta: {
                title: "Tambah Operator MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5502",
                browseRoute: "OperatorMmtBrowse",
            },
        },
        {
            path: "/mmt/daftar/operator/edit/:kode",
            name: "OperatorMmtEdit",
            component: () =>
                import("@/views/mmt/daftar/OperatorMmtFormView.vue"),
            meta: {
                title: "Ubah Operator MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5502",
                browseRoute: "OperatorMmtBrowse",
            },
        },
        {
            path: "/mmt/daftar/mesin",
            name: "MesinMmtBrowse",
            component: () => import("@/views/mmt/daftar/MesinMmtView.vue"),
            meta: {
                title: "Mesin Produksi MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5503",
            },
        },
        {
            path: "/mmt/daftar/mesin/create",
            name: "MesinMmtCreate",
            component: () => import("@/views/mmt/daftar/MesinMmtFormView.vue"),
            meta: {
                title: "Tambah Mesin Produksi MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5503",
                browseRoute: "MesinMmtBrowse",
            },
        },
        {
            path: "/mmt/daftar/mesin/edit/:kode",
            name: "MesinMmtEdit",
            component: () => import("@/views/mmt/daftar/MesinMmtFormView.vue"),
            meta: {
                title: "Ubah Mesin Produksi MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5503",
                browseRoute: "MesinMmtBrowse",
            },
        },

        // ── MMT > Bahan Baku & Produksi (5531 - 5542) ────────────────────────
        {
            path: "/mmt/bahan-baku-produksi/permintaan-pembelian",
            alias: "/mmt/bahan-baku-produksi/pengajuan-permintaan",
            name: "MmtPermintaanPembelianBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanPembelianView.vue"),
            meta: {
                title: "Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5531",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-pembelian/create",
            alias: "/mmt/bahan-baku-produksi/pengajuan-permintaan/create",
            name: "MmtPermintaanPembelianCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanPembelianFormView.vue"),
            meta: {
                title: "Tambah Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5531",
                browseRoute: "MmtPermintaanPembelianBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-pembelian/edit/:nomor",
            alias: "/mmt/bahan-baku-produksi/pengajuan-permintaan/edit/:nomor",
            name: "MmtPermintaanPembelianEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanPembelianFormView.vue"),
            meta: {
                title: "Ubah Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5531",
                browseRoute: "MmtPermintaanPembelianBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-pembelian/print/:nomor",
            alias: "/mmt/bahan-baku-produksi/pengajuan-permintaan/print/:nomor",
            name: "MmtPermintaanPembelianPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanPembelianPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Pembelian Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5531",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/purchase-request",
            alias: [
                "/mmt/bahan-baku-produksi/permintaan-bahan-gudang-utama",
                "/mmt/bahan-baku-produksi/permintaan-bahan",
            ],
            name: "PurchaseRequestBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PurchaseRequestView.vue"),
            meta: {
                title: "Purchase Request (PR)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5532",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/purchase-request/create",
            alias: [
                "/mmt/bahan-baku-produksi/permintaan-bahan-gudang-utama/create",
                "/mmt/bahan-baku-produksi/permintaan-bahan/create",
            ],
            name: "PurchaseRequestCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PurchaseRequestFormView.vue"),
            meta: {
                title: "Tambah Purchase Request (PR)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5532",
                browseRoute: "PurchaseRequestBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/purchase-request/edit/:nomor",
            alias: [
                "/mmt/bahan-baku-produksi/permintaan-bahan-gudang-utama/edit/:nomor",
                "/mmt/bahan-baku-produksi/permintaan-bahan/edit/:nomor",
            ],
            name: "PurchaseRequestEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PurchaseRequestFormView.vue"),
            meta: {
                title: "Ubah Purchase Request (PR)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5532",
                browseRoute: "PurchaseRequestBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/purchase-request/print/:nomor",
            alias: [
                "/mmt/bahan-baku-produksi/permintaan-bahan-gudang-utama/print/:nomor",
                "/mmt/bahan-baku-produksi/permintaan-bahan/print/:nomor",
            ],
            name: "PurchaseRequestPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PurchaseRequestPrintView.vue"),
            meta: {
                title: "Cetak Purchase Request (PR)",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5532",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/penerimaan-bahan",
            name: "PenerimaanBahanBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PenerimaanBahanView.vue"),
            meta: {
                title: "Penerimaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5533",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/penerimaan-bahan/create",
            name: "PenerimaanBahanCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PenerimaanBahanFormView.vue"),
            meta: {
                title: "Tambah Penerimaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5533",
                browseRoute: "PenerimaanBahanBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/penerimaan-bahan/edit/:nomor",
            name: "PenerimaanBahanEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PenerimaanBahanFormView.vue"),
            meta: {
                title: "Ubah Penerimaan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5533",
                browseRoute: "PenerimaanBahanBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/penerimaan-bahan/print/:nomor",
            name: "PenerimaanBahanPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PenerimaanBahanPrintView.vue"),
            meta: {
                title: "Cetak Penerimaan Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5533",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/mutasi-bahan-mmt",
            name: "MutasiBahanMmtBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/MutasiBahanMmtView.vue"),
            meta: {
                title: "Mutasi Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5534",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/mutasi-bahan-mmt/create",
            name: "MutasiBahanMmtCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/MutasiBahanMmtFormView.vue"),
            meta: {
                title: "Tambah Mutasi Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5534",
                browseRoute: "MutasiBahanMmtBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/mutasi-bahan-mmt/edit/:nomor",
            name: "MutasiBahanMmtEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/MutasiBahanMmtFormView.vue"),
            meta: {
                title: "Ubah Mutasi Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5534",
                browseRoute: "MutasiBahanMmtBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/mutasi-bahan-mmt/print/:nomor",
            name: "MutasiBahanMmtPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/MutasiBahanMmtPrintView.vue"),
            meta: {
                title: "Cetak Mutasi Bahan MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5534",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/koreksi-stok-bahan",
            name: "MmtKoreksiStokBahanBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/KoreksiStokBahanView.vue"),
            meta: {
                title: "Koreksi Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/koreksi-stok-bahan/create",
            name: "MmtKoreksiStokBahanCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/KoreksiStokBahanFormView.vue"),
            meta: {
                title: "Tambah Koreksi Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
                browseRoute: "MmtKoreksiStokBahanBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/koreksi-stok-bahan/edit/:nomor",
            name: "MmtKoreksiStokBahanEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/KoreksiStokBahanFormView.vue"),
            meta: {
                title: "Ubah Koreksi Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
                browseRoute: "MmtKoreksiStokBahanBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/koreksi-stok-bahan/print/:nomor",
            name: "MmtKoreksiStokBahanPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/KoreksiStokBahanPrintView.vue"),
            meta: {
                title: "Cetak Koreksi Stok Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5535",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/pengajuan-koreksi-stok",
            name: "PengajuanKoreksiStokBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PengajuanKoreksiStokView.vue"),
            meta: {
                title: "Pengajuan Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/pengajuan-koreksi-stok/create",
            name: "PengajuanKoreksiStokCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PengajuanKoreksiStokFormView.vue"),
            meta: {
                title: "Baru Pengajuan Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
                browseRoute: "PengajuanKoreksiStokBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/pengajuan-koreksi-stok/edit/:nomor",
            name: "PengajuanKoreksiStokEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PengajuanKoreksiStokFormView.vue"),
            meta: {
                title: "Ubah Pengajuan Koreksi Stok",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5535",
                browseRoute: "PengajuanKoreksiStokBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-produksi",
            name: "PermintaanProduksiBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanProduksiView.vue"),
            meta: {
                title: "Permintaan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5536",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-produksi/create",
            name: "PermintaanProduksiCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanProduksiFormView.vue"),
            meta: {
                title: "Tambah Permintaan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5536",
                browseRoute: "PermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-produksi/edit/:nomor",
            name: "PermintaanProduksiEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanProduksiFormView.vue"),
            meta: {
                title: "Ubah Permintaan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5536",
                browseRoute: "PermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/permintaan-produksi/print/:nomor",
            name: "PermintaanProduksiPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PermintaanProduksiPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Produksi",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5536",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/realisasi-permintaan-produksi",
            name: "RealisasiPermintaanProduksiBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/RealisasiPermintaanProduksiView.vue"),
            meta: {
                title: "Realisasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5537",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/realisasi-permintaan-produksi/create",
            name: "RealisasiPermintaanProduksiCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/RealisasiPermintaanProduksiFormView.vue"),
            meta: {
                title: "Tambah Realisasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5537",
                browseRoute: "RealisasiPermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/realisasi-permintaan-produksi/edit/:nomor",
            name: "RealisasiPermintaanProduksiEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/RealisasiPermintaanProduksiFormView.vue"),
            meta: {
                title: "Ubah Realisasi Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5537",
                browseRoute: "RealisasiPermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/realisasi-permintaan-produksi/print/:nomor",
            name: "RealisasiPermintaanProduksiPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/RealisasiPermintaanProduksiPrintView.vue"),
            meta: {
                title: "Cetak Realisasi Produksi",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5537",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/pinjam-bahan-mmt",
            name: "PinjamBahanMmtBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PinjamBahanMmtView.vue"),
            meta: {
                title: "Pinjam Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5538",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/pinjam-bahan-mmt/create",
            name: "PinjamBahanMmtCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/PinjamBahanMmtFormView.vue"),
            meta: {
                title: "Tambah Permintaan Pinjam Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5538",
                browseRoute: "PinjamBahanMmtBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/retur-permintaan-produksi",
            name: "ReturPermintaanProduksiBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/ReturProduksiView.vue"),
            meta: {
                title: "Retur Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5539",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/retur-permintaan-produksi/create",
            name: "ReturPermintaanProduksiCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/ReturProduksiFormView.vue"),
            meta: {
                title: "Tambah Retur Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5539",
                browseRoute: "ReturPermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/retur-permintaan-produksi/edit/:nomor",
            name: "ReturPermintaanProduksiEdit",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/ReturProduksiFormView.vue"),
            meta: {
                title: "Ubah Retur Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5539",
                browseRoute: "ReturPermintaanProduksiBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/retur-permintaan-produksi/print/:nomor",
            name: "ReturPermintaanProduksiPrint",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/ReturProduksiPrintView.vue"),
            meta: {
                title: "Cetak Retur Produksi",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5539",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/search-barcode",
            alias: "/mmt/bahan-baku-produksi/cari-barcode-rol",
            name: "SearchBarcodeView",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/SearchBarcodeView.vue"),
            meta: {
                title: "Search Barcode",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5540",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/create-barcode",
            alias: "/mmt/bahan-baku-produksi/cetak-ulang-barcode-rol",
            name: "CreateBarcodeBrowse",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/CreateBarcodeView.vue"),
            meta: {
                title: "Create Barcode",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5541",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/create-barcode/create",
            alias: "/mmt/bahan-baku-produksi/cetak-ulang-barcode-rol/create",
            name: "CreateBarcodeCreate",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/CreateBarcodeFormView.vue"),
            meta: {
                title: "Create Barcode",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5541",
                browseRoute: "CreateBarcodeBrowse",
            },
        },
        {
            path: "/mmt/bahan-baku-produksi/kartu-barcode",
            alias: "/mmt/bahan-baku-produksi/kartu-stok-bahan-mmt",
            name: "KartuBarcodeView",
            component: () =>
                import("@/views/mmt/bahan-baku-produksi/KartuBarcodeView.vue"),
            meta: {
                title: "Kartu Barcode",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5542",
            },
        },

        // ── MMT > Finance ────────────────────────────────────────────────────
        {
            path: "/mmt/finance/po-bahan",
            name: "PoBahanMmtBrowse",
            // Dilebur ke PO Bahan (Pembelian), cabang P05.
            redirect: { path: "/pembelian/po-bahan", query: { cab: "P05" } },
            meta: {
                title: "PO Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
            },
        },
        {
            path: "/mmt/finance/po-bahan/create",
            name: "PoBahanMmtCreate",
            // Dilebur ke form PO Bahan (Jenis PO = MMT).
            redirect: {
                path: "/pembelian/po-bahan/create",
                query: { jenis: "MMT" },
            },
            meta: {
                title: "Tambah PO Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
            },
        },
        {
            path: "/mmt/finance/po-bahan/edit/:nomor",
            name: "PoBahanMmtEdit",
            redirect: (to) => ({
                path: `/pembelian/po-bahan/edit/${encodeURIComponent(String(to.params.nomor))}`,
                query: { jenis: "MMT" },
            }),
            meta: {
                title: "Ubah PO Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
            },
        },
        {
            path: "/mmt/finance/po-bahan/print/:nomor",
            name: "PoBahanMmtPrint",
            component: () =>
                import("@/views/mmt/finance/PoBahanMmtPrintView.vue"),
            meta: {
                title: "Cetak PO Bahan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "52",
                browseRoute: "PoBahanMmtBrowse",
            },
        },
        {
            // Dilebur ke PO External (Pembelian), cabang MMT (P02/P05/MT1).
            path: "/mmt/finance/po-external",
            name: "PoExternalMmtBrowse",
            redirect: (to) => ({
                path: "/pembelian/po-external",
                query: { cab: String(to.query.cab || "P05") },
            }),
            meta: {
                title: "PO External MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
            },
        },
        {
            // Dilebur ke form PO External (Pembelian), cabang MMT via ?cab=.
            path: "/mmt/finance/po-external/create",
            name: "PoExternalMmtCreate",
            redirect: (to) => ({
                path: "/pembelian/po-external/create",
                query: { cab: String(to.query.cab || "P05") },
            }),
            meta: {
                title: "Buat PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
                browseRoute: "PoExternalMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/po-external/edit/:nomor",
            name: "PoExternalMmtEdit",
            redirect: (to) => ({
                path: `/pembelian/po-external/edit/${encodeURIComponent(String(to.params.nomor))}`,
                query: { cab: String(to.query.cab || "P05") },
            }),
            meta: {
                title: "Ubah PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "144",
                browseRoute: "PoExternalMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/po-external/print/:nomor",
            name: "PoExternalMmtPrint",
            component: () =>
                import("@/views/mmt/finance/PoExternalMmtPrintView.vue"),
            meta: {
                title: "Cetak PO External MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "144",
                browseRoute: "PoExternalMmtBrowse",
            },
        },
        {
            // Digabung ke menu PO Jasa (Lintas Divisi); cabang P05 menampilkan tabel MMT.
            path: "/mmt/finance/po-jasa",
            name: "PoJasaMmtBrowse",
            redirect: { path: "/garmen/po-jasa", query: { cab: "P05" } },
        },
        {
            path: "/mmt/finance/po-jasa/create",
            name: "PoJasaMmtCreate",
            component: () =>
                import("@/views/mmt/finance/PoJasaMmtFormView.vue"),
            meta: {
                title: "Tambah PO Jasa MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/po-jasa/edit/:nomor",
            name: "PoJasaMmtEdit",
            component: () =>
                import("@/views/mmt/finance/PoJasaMmtFormView.vue"),
            meta: {
                title: "Ubah PO Jasa MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/po-jasa/print/:nomor",
            name: "PoJasaMmtPrint",
            component: () =>
                import("@/views/mmt/finance/PoJasaMmtPrintView.vue"),
            meta: {
                title: "Cetak PO Jasa MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/po-jasa/print-sj/:nomor",
            name: "PoJasaMmtPrintSj",
            component: () =>
                import("@/views/mmt/finance/PoJasaMmtPrintView.vue"),
            meta: {
                title: "Cetak Kwitansi PO Jasa MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "102",
                browseRoute: "PoJasaMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/retur-beli",
            name: "ReturBeliMmtBrowse",
            component: () => import("@/views/mmt/finance/ReturBeliMmtView.vue"),
            meta: {
                title: "Retur Beli MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5506",
            },
        },
        {
            path: "/mmt/finance/retur-beli/create",
            name: "ReturBeliMmtCreate",
            component: () =>
                import("@/views/mmt/finance/ReturBeliMmtFormView.vue"),
            meta: {
                title: "Tambah Retur Beli MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5506",
                browseRoute: "ReturBeliMmtBrowse",
            },
        },
        {
            path: "/mmt/finance/retur-beli/edit/:nomor",
            name: "ReturBeliMmtEdit",
            component: () =>
                import("@/views/mmt/finance/ReturBeliMmtFormView.vue"),
            meta: {
                title: "Ubah Retur Beli MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5506",
                browseRoute: "ReturBeliMmtBrowse",
            },
        },

        // ── MMT > LHK ────────────────────────────────────────────────────────
        {
            path: "/mmt/lhk/mesin-cetak",
            name: "LhkCetakMesinBrowse",
            component: () => import("@/views/mmt/lhk/LhkCetakMesinView.vue"),
            meta: {
                title: "LHK Cetak (Mesin)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5507",
            },
        },
        {
            path: "/mmt/lhk/mesin-cetak/create",
            name: "LhkCetakMesinCreate",
            component: () =>
                import("@/views/mmt/lhk/LhkCetakMesinFormView.vue"),
            meta: {
                title: "Tambah LHK Cetak Mesin",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5507",
                browseRoute: "LhkCetakMesinBrowse",
            },
        },
        {
            path: "/mmt/lhk/mesin-cetak/edit/:nomor",
            name: "LhkCetakMesinEdit",
            component: () =>
                import("@/views/mmt/lhk/LhkCetakMesinFormView.vue"),
            meta: {
                title: "Ubah LHK Cetak Mesin",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5507",
                browseRoute: "LhkCetakMesinBrowse",
            },
        },
        {
            path: "/mmt/lhk/mesin-cetak/print/:nomor",
            name: "LhkCetakMesinPrint",
            component: () =>
                import("@/views/mmt/lhk/LhkCetakMesinPrintView.vue"),
            meta: {
                title: "Cetak LHK Cetak Mesin",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5507",
                browseRoute: "LhkCetakMesinBrowse",
            },
        },
        {
            path: "/mmt/lhk/cetak-mmt",
            name: "LhkApprovalCetakBrowse",
            component: () => import("@/views/mmt/lhk/LhkApprovalCetakView.vue"),
            meta: {
                title: "LHK Approval Cetak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5508",
            },
        },
        {
            path: "/mmt/lhk/cetak-mmt/create",
            name: "LhkApprovalCetakCreate",
            component: () =>
                import("@/views/mmt/lhk/LhkApprovalCetakFormView.vue"),
            meta: {
                title: "Baru LHK Approval Cetak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5508",
                browseRoute: "LhkApprovalCetakBrowse",
            },
        },
        {
            path: "/mmt/lhk/cetak-mmt/edit/:nomor",
            name: "LhkApprovalCetakEdit",
            component: () =>
                import("@/views/mmt/lhk/LhkApprovalCetakFormView.vue"),
            meta: {
                title: "Ubah LHK Approval Cetak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5508",
                browseRoute: "LhkApprovalCetakBrowse",
            },
        },
        {
            path: "/mmt/lhk/tekstil",
            name: "LhkTekstilBrowse",
            component: () => import("@/views/mmt/lhk/LhkTekstilView.vue"),
            meta: {
                title: "LHK Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5509",
            },
        },
        {
            path: "/mmt/lhk/tekstil/create",
            name: "LhkTekstilCreate",
            component: () => import("@/views/mmt/lhk/LhkTekstilFormView.vue"),
            meta: {
                title: "Baru LHK Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5509",
                browseRoute: "LhkTekstilBrowse",
            },
        },
        {
            path: "/mmt/lhk/tekstil/edit/:nomor",
            name: "LhkTekstilEdit",
            component: () => import("@/views/mmt/lhk/LhkTekstilFormView.vue"),
            meta: {
                title: "Ubah LHK Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5509",
                browseRoute: "LhkTekstilBrowse",
            },
        },
        {
            path: "/mmt/lhk/tekstil/print/:nomor",
            name: "LhkTekstilPrint",
            component: () => import("@/views/mmt/lhk/LhkTekstilPrintView.vue"),
            meta: {
                title: "Cetak LHK Tekstil",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5509",
            },
        },
        {
            path: "/mmt/lhk/tekstil/approve",
            name: "LhkApprovalTekstilBrowse",
            component: () =>
                import("@/views/mmt/lhk/LhkApprovalTekstilView.vue"),
            meta: {
                title: "LHK Approval Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5510",
            },
        },
        {
            path: "/mmt/lhk/tekstil/approve/create",
            name: "LhkApprovalTekstilCreate",
            component: () =>
                import("@/views/mmt/lhk/LhkApprovalTekstilFormView.vue"),
            meta: {
                title: "Baru Approval Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5510",
                browseRoute: "LhkApprovalTekstilBrowse",
            },
        },
        {
            path: "/mmt/lhk/tekstil/approve/edit/:nomor",
            name: "LhkApprovalTekstilEdit",
            component: () =>
                import("@/views/mmt/lhk/LhkApprovalTekstilFormView.vue"),
            meta: {
                title: "Ubah Approval Tekstil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5510",
                browseRoute: "LhkApprovalTekstilBrowse",
            },
        },
        {
            path: "/mmt/lhk/finishing",
            name: "LhkFinishingBrowse",
            component: () => import("@/views/mmt/lhk/LhkFinishingView.vue"),
            meta: {
                title: "LHK Finishing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5511",
            },
        },
        {
            path: "/mmt/lhk/finishing/create",
            name: "LhkFinishingCreate",
            component: () => import("@/views/mmt/lhk/LhkFinishingFormView.vue"),
            meta: {
                title: "Baru LHK Finishing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5511",
                browseRoute: "LhkFinishingBrowse",
            },
        },
        {
            path: "/mmt/lhk/finishing/edit/:nomor",
            name: "LhkFinishingEdit",
            component: () => import("@/views/mmt/lhk/LhkFinishingFormView.vue"),
            meta: {
                title: "Ubah LHK Finishing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5511",
                browseRoute: "LhkFinishingBrowse",
            },
        },
        {
            path: "/mmt/lhk/finishing/rekap",
            name: "LhkFinishingRekap",
            component: () =>
                import("@/views/mmt/lhk/LhkFinishingRekapFormView.vue"),
            meta: {
                title: "Rekap LHK Finishing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5511",
                browseRoute: "LhkFinishingBrowse",
            },
        },
        {
            path: "/mmt/lhk/finishing/acc/:nomor",
            name: "LhkFinishingAcc",
            component: () =>
                import("@/views/mmt/lhk/LhkFinishingAccFormView.vue"),
            meta: {
                title: "ACC LHK Finishing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5511",
                browseRoute: "LhkFinishingBrowse",
            },
        },
        {
            path: "/mmt/lhk/proof",
            name: "LhkProofBrowse",
            component: () => import("@/views/mmt/lhk/LhkProofView.vue"),
            meta: {
                title: "LHK Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5512",
            },
        },
        {
            path: "/mmt/lhk/proof/create",
            name: "LhkProofCreate",
            component: () => import("@/views/mmt/lhk/LhkProofFormView.vue"),
            meta: {
                title: "Baru LHK Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5512",
                browseRoute: "LhkProofBrowse",
            },
        },
        {
            path: "/mmt/lhk/proof/edit/:nomor",
            name: "LhkProofEdit",
            component: () => import("@/views/mmt/lhk/LhkProofFormView.vue"),
            meta: {
                title: "Ubah LHK Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5512",
                browseRoute: "LhkProofBrowse",
            },
        },
        {
            path: "/mmt/lhk/paperprint",
            name: "LhkPaperprintBrowse",
            component: () => import("@/views/mmt/lhk/LhkPaperprintView.vue"),
            meta: {
                title: "LHK Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5513",
            },
        },
        {
            path: "/mmt/lhk/paperprint/create",
            name: "LhkPaperprintCreate",
            component: () =>
                import("@/views/mmt/lhk/LhkPaperprintFormView.vue"),
            meta: {
                title: "Baru LHK Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5513",
                browseRoute: "LhkPaperprintBrowse",
            },
        },
        {
            path: "/mmt/lhk/paperprint/edit/:nomor",
            name: "LhkPaperprintEdit",
            component: () =>
                import("@/views/mmt/lhk/LhkPaperprintFormView.vue"),
            meta: {
                title: "Ubah LHK Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5513",
                browseRoute: "LhkPaperprintBrowse",
            },
        },
        {
            path: "/mmt/lhk/sublim",
            name: "LhkSublimBrowse",
            component: () => import("@/views/mmt/lhk/LhkSublimView.vue"),
            meta: {
                title: "LHK Sublim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5514",
            },
        },
        {
            path: "/mmt/lhk/sublim/create",
            name: "LhkSublimCreate",
            component: () => import("@/views/mmt/lhk/LhkSublimFormView.vue"),
            meta: {
                title: "Baru LHK Sublim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5514",
                browseRoute: "LhkSublimBrowse",
            },
        },
        {
            path: "/mmt/lhk/sublim/edit/:nomor",
            name: "LhkSublimEdit",
            component: () => import("@/views/mmt/lhk/LhkSublimFormView.vue"),
            meta: {
                title: "Ubah LHK Sublim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5514",
                browseRoute: "LhkSublimBrowse",
            },
        },
        {
            path: "/mmt/lhk/layout",
            name: "LhkLayoutBrowse",
            component: () => import("@/views/mmt/lhk/LhkLayoutView.vue"),
            meta: {
                title: "LHK Layout",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5515",
            },
        },
        {
            path: "/mmt/lhk/layout/create",
            name: "LhkLayoutCreate",
            component: () => import("@/views/mmt/lhk/LhkLayoutFormView.vue"),
            meta: {
                title: "Baru LHK Layout",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5515",
                browseRoute: "LhkLayoutBrowse",
            },
        },
        {
            path: "/mmt/lhk/layout/edit/:nomor",
            name: "LhkLayoutEdit",
            component: () => import("@/views/mmt/lhk/LhkLayoutFormView.vue"),
            meta: {
                title: "Ubah LHK Layout",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5515",
                browseRoute: "LhkLayoutBrowse",
            },
        },

        // ── MMT > Menu Transaksi Khusus (5516 - 5530) ─────────────────────────────────
        // 1. Maklon Barang (OFF -> dialihkan ke Lintas Divisi)
        {
            path: "/mmt/maklon/barang",
            redirect: "/garmen/maklon/makloon-barang",
        },
        {
            path: "/mmt/maklon/barang/print/:nomor(.*)*",
            name: "MaklonBarangMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/MaklonBarangPrintView.vue"),
            meta: {
                title: "Cetak Maklon Barang",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5516",
            },
        },
        {
            path: "/mmt/maklon/barang/print-gabungan/:nomor/:sjkNomor?",
            name: "MaklonGabunganMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/MaklonGabunganPrintView.vue"),
            meta: {
                title: "Cetak Maklon Gabungan",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5516",
            },
        },

        // 2. SJ Hasil Maklon (OFF -> dialihkan ke Lintas Divisi)
        {
            path: "/mmt/sj-hasil-maklon",
            redirect: "/garmen/makloon/sj-hasil-makloon",
        },
        {
            path: "/mmt/sj-hasil-maklon/create",
            redirect: "/garmen/makloon/sj-hasil-makloon/create",
        },
        {
            path: "/mmt/sj-hasil-maklon/print/:nomor(.*)*",
            name: "SjHasilMaklonMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/SjHasilMaklonPrintView.vue"),
            meta: {
                title: "Cetak SJ Hasil Maklon",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5517",
            },
        },

        // 3. Planning Produksi
        {
            path: "/mmt/planning-produksi",
            name: "PlanningProduksiMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/PlanningProduksiMmtView.vue"),
            meta: {
                title: "Planning Produksi MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5518",
            },
        },
        {
            path: "/mmt/planning-produksi-form",
            alias: [
                "/mmt/planning-produksi/create",
                "/mmt/planning-produksi/edit/:nomor(.*)*",
            ],
            name: "PlanningProduksiMmtForm",
            component: () =>
                import("@/views/mmt/transaksi/FormPlanningProduksiView.vue"),
            meta: {
                title: "Form Planning Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5518",
            },
        },

        // 4. Komitmen Kirim
        {
            path: "/mmt/komitmen-kirim",
            name: "KomitmenKirimMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/KomitmenKirimMmtView.vue"),
            meta: {
                title: "Komitmen Kirim MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5519",
            },
        },
        {
            path: "/mmt/komitmen-kirim/new",
            alias: ["/mmt/komitmen-kirim/create", "/mmt/komitmen-kirim/:nomor"],
            name: "KomitmenKirimMmtForm",
            component: () =>
                import("@/views/mmt/transaksi/FormKomitmenKirimView.vue"),
            meta: {
                title: "Form Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5519",
            },
        },

        // 5. MAP (Memo Approval Produk)
        {
            path: "/mmt/map",
            name: "MapMmtBrowse",
            redirect: "/penjualan/map", // dilebur
            meta: {
                title: "Memo Approval Produk (MAP) MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5520",
            },
        },
        {
            path: "/mmt/map/print/:nomor(.*)*",
            name: "MapMmtPrint",
            component: () => import("@/views/mmt/transaksi/MapPrintView.vue"),
            meta: {
                title: "Cetak MAP",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5520",
                // ?preview=1 (tanpa cetak) boleh dibuka tanpa hak akses menu MAP
                bebasPreview: true,
            },
        },

        // 6. BAST-MAP
        {
            path: "/mmt/bast-map",
            name: "BastMapMmtBrowse",
            redirect: "/garmen/cetak-bast", // dilebur
            meta: {
                title: "BAST-MAP MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5521",
            },
        },
        {
            path: "/mmt/bast-map/new",
            alias: "/mmt/bast-map/create",
            name: "BastMmtNew",
            component: () =>
                import("@/views/mmt/transaksi/FormBastMmtView.vue"),
            meta: {
                title: "Input BAST-MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5521",
                altMenuIds: ["117"],
            },
        },
        {
            path: "/mmt/bast-map/edit/:nomor(.*)*",
            name: "BastMmtEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormBastMmtView.vue"),
            meta: {
                title: "Edit BAST-MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5521",
                altMenuIds: ["117"],
            },
        },
        {
            path: "/mmt/bast-map/print/:nomor(.*)*",
            name: "BastMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/BastMmtPrintView.vue"),
            meta: {
                title: "Cetak BAST-MAP",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5521",
                altMenuIds: ["117"],
            },
        },

        // 7. Relationship Map
        {
            path: "/mmt/relationship-map",
            name: "RelationshipMapMmtBrowse",
            redirect: "/tools/relationship-map", // dilebur
            meta: {
                title: "Relationship Map MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5522",
            },
        },

        // 8. SO to SPK
        {
            path: "/mmt/so-spk",
            name: "SoToSpkMmtBrowse",
            component: () => import("@/views/mmt/transaksi/SoToSpkMmtView.vue"),
            meta: {
                title: "SO TO SPK (Surat Perintah Kerja) MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5523",
            },
        },
        {
            path: "/mmt/so-spk/new",
            alias: "/mmt/so-spk/create",
            name: "SoToSpkMmtNew",
            component: () =>
                import("@/views/mmt/transaksi/FormSoToSpkView.vue"),
            meta: {
                title: "Input SPK Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5523",
            },
        },
        {
            path: "/mmt/so-spk/edit/:nomor(.*)*",
            name: "SoToSpkMmtEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormSoToSpkView.vue"),
            meta: {
                title: "Edit SPK Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5523",
            },
        },
        {
            path: "/mmt/so-spk/print/:nomor(.*)*",
            name: "SoToSpkMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/SoToSpkPrintView.vue"),
            meta: {
                title: "Cetak SPK Produksi",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5523",
            },
        },
        {
            path: "/mmt/spk/print/:nomor(.*)*",
            name: "SpkPrintView",
            component: () => import("@/views/mmt/transaksi/SpkPrintView.vue"),
            meta: {
                title: "Cetak SPK Ringkas",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5523",
            },
        },

        // 9. STBJ
        {
            path: "/mmt/stbj",
            name: "StbjMmtBrowse",
            component: () => import("@/views/mmt/transaksi/StbjMmtView.vue"),
            meta: {
                title: "STBJ MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5524",
            },
        },
        {
            path: "/mmt/stbj/new",
            alias: "/mmt/stbj/create",
            name: "StbjMmtNew",
            component: () => import("@/views/mmt/transaksi/FormStbjView.vue"),
            meta: {
                title: "Input STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5524",
            },
        },
        {
            path: "/mmt/stbj/edit/:nomor(.*)*",
            name: "StbjMmtEdit",
            component: () => import("@/views/mmt/transaksi/FormStbjView.vue"),
            meta: {
                title: "Edit STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5524",
            },
        },

        // 10. Surat Jalan
        {
            path: "/mmt/surat-jalan",
            name: "SuratJalanMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/SuratJalanMmtView.vue"),
            meta: {
                title: "Surat Jalan MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5525",
            },
        },
        {
            path: "/mmt/surat-jalan/print/:nomor(.*)*",
            name: "SuratJalanMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/SuratJalanPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5525",
            },
        },

        // 11. Surat Jalan Approve
        {
            path: "/mmt/surat-jalan/approve",
            name: "SuratJalanApproveMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/SuratJalanApproveMmtView.vue"),
            meta: {
                title: "Surat Jalan Approve MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5526",
            },
        },
        {
            path: "/mmt/surat-jalan/approve/new",
            alias: "/mmt/surat-jalan/approve/:nomor(.*)*",
            name: "SuratJalanApproveMmtForm",
            component: () =>
                import("@/views/mmt/transaksi/FormSuratJalanApvView.vue"),
            meta: {
                title: "Form Surat Jalan Approve",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5526",
            },
        },

        // 12. Jadwal Kirim
        {
            path: "/mmt/jadwal-kirim",
            name: "JadwalKirimMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/JadwalKirimMmtView.vue"),
            meta: {
                title: "Jadwal Kirim MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5527",
            },
        },
        {
            path: "/mmt/jadwal-kirim/new",
            alias: "/mmt/jadwal-kirim/create",
            name: "JadwalKirimMmtNew",
            component: () =>
                import("@/views/mmt/transaksi/FormJadwalKirimView.vue"),
            meta: {
                title: "Input Jadwal Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5527",
            },
        },
        {
            path: "/mmt/jadwal-kirim/edit/:nomor(.*)*",
            name: "JadwalKirimMmtEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormJadwalKirimView.vue"),
            meta: {
                title: "Edit Jadwal Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5527",
            },
        },
        {
            path: "/mmt/jadwal-kirim/print/:nomor(.*)*",
            name: "JadwalKirimMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/JadwalKirimPrintView.vue"),
            meta: {
                title: "Cetak Jadwal Kirim",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5527",
            },
        },

        // 13. PO Internal (Paperprint)
        {
            path: "/mmt/po-paperprint",
            name: "PoInternalPaperprintMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/PoInternalPaperprintMmtView.vue"),
            meta: {
                title: "PO Internal MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5528",
            },
        },
        {
            path: "/mmt/po-paperprint/new",
            alias: "/mmt/po-paperprint/create",
            name: "PoPaperprintNew",
            component: () =>
                import("@/views/mmt/transaksi/FormPoPaperprintView.vue"),
            meta: {
                title: "Input PO Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5528",
            },
        },
        {
            path: "/mmt/po-paperprint/edit/:nomor(.*)*",
            name: "PoPaperprintEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormPoPaperprintView.vue"),
            meta: {
                title: "Edit PO Paperprint",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5528",
            },
        },
        {
            path: "/mmt/po-paperprint/print/:nomor(.*)*",
            name: "PoPaperprintMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/PoInternalPrintView.vue"),
            meta: {
                title: "Cetak PO Paperprint",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5528",
            },
        },

        // 14. Mutasi Internal
        {
            path: "/mmt/mutasi-internal",
            name: "MutasiInternalMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/MutasiInternalMmtView.vue"),
            meta: {
                title: "Mutasi Internal MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5529",
            },
        },
        {
            path: "/mmt/mutasi-internal/new",
            alias: "/mmt/mutasi-internal/create",
            name: "MutasiInternalMmtNew",
            component: () =>
                import("@/views/mmt/transaksi/FormMutasiInternalView.vue"),
            meta: {
                title: "Input Mutasi Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5529",
            },
        },
        {
            path: "/mmt/mutasi-internal/edit/:nomor(.*)*",
            name: "MutasiInternalMmtEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormMutasiInternalView.vue"),
            meta: {
                title: "Edit Mutasi Internal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5529",
            },
        },
        {
            path: "/mmt/mutasi-internal/print/:nomor(.*)*",
            name: "MutasiInternalMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/MutasiInternalPrintView.vue"),
            meta: {
                title: "Cetak Mutasi Internal",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5529",
            },
        },

        // 15. Penerimaan PO External
        {
            path: "/mmt/penerimaan-po-external",
            name: "PenerimaanPoExtMmtBrowse",
            component: () =>
                import("@/views/mmt/transaksi/PenerimaanPoExtMmtView.vue"),
            meta: {
                title: "Penerimaan PO External MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5530",
            },
        },
        {
            path: "/mmt/penerimaan-po-external/new",
            alias: "/mmt/penerimaan-po-external/create",
            name: "PenerimaanPoExtMmtNew",
            component: () =>
                import("@/views/mmt/transaksi/FormPenerimaanPoExtMmtView.vue"),
            meta: {
                title: "Input Penerimaan PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5530",
            },
        },
        {
            path: "/mmt/penerimaan-po-external/edit/:nomor(.*)*",
            name: "PenerimaanPoExtMmtEdit",
            component: () =>
                import("@/views/mmt/transaksi/FormPenerimaanPoExtMmtView.vue"),
            meta: {
                title: "Edit Penerimaan PO External",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5530",
            },
        },
        {
            path: "/mmt/penerimaan-po-external/print/:nomor",
            name: "PenerimaanPoExtMmtPrint",
            component: () =>
                import("@/views/mmt/transaksi/PenerimaanPoExtMmtPrintView.vue"),
            meta: {
                title: "Cetak Penerimaan PO External MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5530",
            },
        },

        // ── Penjualan ───────────────────────────────────────────────────────
        {
            path: "/penjualan/mppb",
            name: "MppbBrowse",
            component: () => import("@/views/penjualan/MppbView.vue"),
            meta: {
                title: "Memo Permintaan Pembelian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "150",
            },
        },
        {
            path: "/penjualan/mppb/create",
            name: "MppbFormCreate",
            component: () => import("@/views/penjualan/MppbFormView.vue"),
            meta: {
                title: "Buat MPPB Baru",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "150",
                browseRoute: "MppbBrowse",
            },
        },
        {
            path: "/penjualan/mppb/edit/:nomor",
            name: "MppbFormEdit",
            component: () => import("@/views/penjualan/MppbFormView.vue"),
            meta: {
                title: "Ubah MPPB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "150",
                browseRoute: "MppbBrowse",
            },
        },
        {
            path: "/penjualan/mppb/print/:nomor",
            name: "MppbPrint",
            component: () => import("@/views/penjualan/MppbPrintView.vue"),
            meta: {
                title: "Cetak MPPB",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "150",
            },
        },
        {
            path: "/penjualan/pra-order",
            name: "PraOrder",
            component: () => import("@/views/penjualan/PraOrderView.vue"),
            meta: {
                title: "Pra Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "175",
            },
        },
        {
            path: "/penjualan/pra-order/create",
            name: "PraOrderCreate",
            component: () => import("@/views/penjualan/PraOrderFormView.vue"),
            meta: {
                title: "Tambah Pra Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "175",
            },
        },
        {
            path: "/penjualan/pra-order/edit/:nomor",
            name: "PraOrderEdit",
            component: () => import("@/views/penjualan/PraOrderFormView.vue"),
            meta: {
                title: "Ubah Pra Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "175",
            },
        },
        {
            path: "/penjualan/pra-order/print/:nomor",
            name: "PraOrderPrint",
            component: () => import("@/views/penjualan/PraOrderPrintView.vue"),
            meta: {
                title: "Cetak Pra Order",
                layout: "BlankLayout", // WAJIB BlankLayout
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/minta-harga",
            name: "PermintaanHarga",
            component: () => import("@/views/penjualan/MintaHargaView.vue"),
            meta: {
                title: "Permintaan Harga",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "166", // Wajib sama dengan ID di database
            },
        },
        // Tambah Permintaan Harga (Baru)
        {
            path: "/penjualan/minta-harga/create",
            name: "PermintaanHargaCreate",
            component: () => import("@/views/penjualan/MintaHargaFormView.vue"),
            meta: {
                title: "Tambah Permintaan Harga",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "166",
            },
        },
        // Ubah Permintaan Harga (Edit)
        {
            path: "/penjualan/minta-harga/edit/:nomor",
            name: "PermintaanHargaEdit",
            component: () => import("@/views/penjualan/MintaHargaFormView.vue"),
            meta: {
                title: "Ubah Permintaan Harga",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "166",
            },
        },
        {
            path: "/penjualan/penawaran",
            name: "PenawaranBrowse",
            component: () => import("@/views/penjualan/PenawaranView.vue"),
            meta: {
                title: "Penawaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "151", // Sesuai ID di database Delphi
            },
        },
        {
            path: "/penjualan/penawaran/create",
            name: "PenawaranFormCreate",
            component: () => import("@/views/penjualan/PenawaranFormView.vue"),
            meta: {
                title: "Tambah Penawaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "151",
            },
        },
        {
            path: "/penjualan/penawaran/edit/:nomor",
            name: "PenawaranFormEdit",
            component: () => import("@/views/penjualan/PenawaranFormView.vue"),
            meta: {
                title: "Ubah Penawaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "151",
            },
        },
        {
            path: "/penjualan/penawaran/print/:nomor",
            name: "PenawaranPrint",
            component: () => import("@/views/penjualan/PenawaranPrintView.vue"),
            meta: {
                title: "Cetak Penawaran",
                layout: "BlankLayout", // WAJIB BlankLayout
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/permintaan-desain",
            name: "PermintaanDesainBrowse",
            component: () =>
                import("@/views/penjualan/PermintaanDesainView.vue"),
            meta: {
                title: "Permintaan Desain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "184",
            },
        },
        {
            path: "/penjualan/permintaan-desain/create",
            name: "PermintaanDesainCreate",
            component: () =>
                import("@/views/penjualan/PermintaanDesainFormView.vue"),
            meta: {
                title: "Tambah Permintaan Desain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "184",
                browseRoute: "PermintaanDesainBrowse",
            },
        },
        {
            path: "/penjualan/permintaan-desain/edit/:nomor",
            name: "PermintaanDesainEdit",
            component: () =>
                import("@/views/penjualan/PermintaanDesainFormView.vue"),
            meta: {
                title: "Edit Permintaan Desain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "184",
                browseRoute: "PermintaanDesainBrowse",
            },
        },
        {
            path: "/penjualan/permintaan-desain/print/:nomor",
            name: "PermintaanDesainPrint",
            component: () =>
                import("@/views/penjualan/PermintaanDesainPrintView.vue"),
            meta: {
                title: "Cetak Permintaan Desain",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/lhk-desain",
            name: "LhkDesainBrowse",
            component: () => import("@/views/penjualan/LhkDesainView.vue"),
            meta: {
                title: "LHK Desain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "185",
            },
        },
        {
            path: "/penjualan/terima-mutasi",
            name: "TerimaMutasiBrowse",
            component: () =>
                import("@/views/penjualan/TerimaMutasiDariProduksiView.vue"),
            meta: {
                title: "Terima Mutasi dari Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "191",
            },
        },
        {
            path: "/penjualan/sales-order",
            name: "SalesOrderBrowse",
            component: () => import("@/views/penjualan/SalesOrderView.vue"),
            meta: {
                title: "Sales Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "172",
            },
        },
        {
            path: "/penjualan/sales-order/create",
            name: "SalesOrderCreate",
            component: () => import("@/views/penjualan/SalesOrderFormView.vue"),
            meta: {
                title: "Tambah Sales Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "172",
                browseRoute: "SalesOrderBrowse",
            },
        },
        {
            path: "/penjualan/sales-order/edit/:nomor",
            name: "SalesOrderEdit",
            component: () => import("@/views/penjualan/SalesOrderFormView.vue"),
            meta: {
                title: "Ubah Sales Order",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "172",
                browseRoute: "SalesOrderBrowse",
            },
        },
        {
            path: "/penjualan/sales-order/print/:nomor",
            name: "SalesOrderPrint",
            component: () =>
                import("@/views/penjualan/SalesOrderPrintView.vue"),
            meta: {
                title: "Cetak Sales Order",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/pra-sj",
            name: "PraSJBrowse",
            component: () => import("@/views/penjualan/PraSJView.vue"),
            meta: {
                title: "Pra Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "168",
            },
        },
        {
            path: "/penjualan/alokasi-so",
            name: "AlokasiSoBrowse",
            component: () => import("@/views/penjualan/AlokasiSoView.vue"),
            meta: {
                title: "Alokasi SO",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "183",
            },
        },
        {
            path: "/penjualan/pra-sj/create",
            name: "PraSJFormCreate",
            component: () => import("@/views/penjualan/PraSJFormView.vue"),
            meta: {
                title: "Tambah Pra SJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "168",
                browseRoute: "PraSJBrowse",
            },
        },
        {
            path: "/penjualan/pra-sj/edit/:praSj",
            name: "PraSJFormEdit",
            component: () => import("@/views/penjualan/PraSJFormView.vue"),
            meta: {
                title: "Ubah Pra SJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "168",
                browseRoute: "PraSJBrowse",
            },
        },
        {
            path: "/penjualan/surat-jalan",
            name: "SuratJalanBrowse",
            component: () => import("@/views/penjualan/SuratJalanView.vue"),
            meta: {
                title: "Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "153",
            },
        },
        {
            path: "/penjualan/surat-jalan/create",
            name: "SuratJalanFormCreate",
            component: () => import("@/views/penjualan/SuratJalanFormView.vue"),
            meta: {
                title: "Tambah Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "153",
                browseRoute: "SuratJalanBrowse",
            },
        },
        {
            path: "/penjualan/surat-jalan/edit/:nomor",
            name: "SuratJalanFormEdit",
            component: () => import("@/views/penjualan/SuratJalanFormView.vue"),
            meta: {
                title: "Ubah Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "153",
                browseRoute: "SuratJalanBrowse",
            },
        },
        {
            path: "/penjualan/surat-jalan/print",
            name: "SuratJalanPrint",
            component: () =>
                import("@/views/penjualan/SuratJalanPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/sj-tak-normal",
            name: "SjTakNormalBrowse",
            component: () => import("@/views/penjualan/SjTakNormalView.vue"),
            meta: {
                title: "Surat Jalan Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "154",
            },
        },
        {
            path: "/penjualan/sj-tak-normal/create",
            name: "SjTakNormalFormCreate",
            component: () =>
                import("@/views/penjualan/SjTakNormalFormView.vue"),
            meta: {
                title: "Tambah Surat Jalan Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "154",
                browseRoute: "SjTakNormalBrowse",
            },
        },
        {
            path: "/penjualan/sj-tak-normal/edit/:nomor",
            name: "SjTakNormalFormEdit",
            component: () =>
                import("@/views/penjualan/SjTakNormalFormView.vue"),
            meta: {
                title: "Ubah Surat Jalan Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "154",
                browseRoute: "SjTakNormalBrowse",
            },
        },
        {
            path: "/penjualan/sj-tak-normal/print",
            name: "SjTakNormalPrint",
            component: () =>
                import("@/views/penjualan/SjTakNormalPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan Tak Normal",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/update-status-sj",
            name: "UpdateStatusSjBrowse",
            component: () => import("@/views/penjualan/UpdateStatusSjView.vue"),
            meta: {
                title: "Update Status Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "155",
            },
        },
        {
            path: "/penjualan/approval-sj",
            name: "ApprovalSjBrowse",
            component: () => import("@/views/penjualan/ApprovalSjView.vue"),
            meta: {
                title: "Approval Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "165",
            },
        },
        {
            path: "/penjualan/invoice",
            name: "InvoiceBrowse",
            component: () => import("@/views/penjualan/InvoiceView.vue"),
            meta: {
                title: "Invoice",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "156",
            },
        },
        {
            path: "/penjualan/invoice/create",
            name: "InvoiceFormCreate",
            component: () => import("@/views/penjualan/InvoiceFormView.vue"),
            meta: {
                title: "Tambah Invoice",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "156",
                browseRoute: "InvoiceBrowse",
            },
        },
        {
            path: "/penjualan/invoice/edit/:nomor",
            name: "InvoiceFormEdit",
            component: () => import("@/views/penjualan/InvoiceFormView.vue"),
            meta: {
                title: "Ubah Invoice",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "156",
                browseRoute: "InvoiceBrowse",
            },
        },
        {
            path: "/penjualan/invoice/print",
            name: "InvoicePrint",
            component: () => import("@/views/penjualan/InvoicePrintView.vue"),
            meta: {
                title: "Cetak Invoice",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/invoice-proforma",
            name: "InvoiceProformaBrowse",
            component: () =>
                import("@/views/penjualan/InvoiceProformaView.vue"),
            meta: {
                title: "Invoice Proforma",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "157",
            },
        },
        {
            path: "/penjualan/invoice-proforma/create",
            name: "InvoiceProformaCreate",
            component: () =>
                import("@/views/penjualan/InvoiceProformaFormView.vue"),
            meta: {
                title: "Tambah Invoice Proforma",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "157",
                browseRoute: "InvoiceProformaBrowse",
            },
        },
        {
            path: "/penjualan/invoice-proforma/edit/:nomor",
            name: "InvoiceProformaEdit",
            component: () =>
                import("@/views/penjualan/InvoiceProformaFormView.vue"),
            meta: {
                title: "Edit Invoice Proforma",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "157",
                browseRoute: "InvoiceProformaBrowse",
            },
        },
        {
            path: "/penjualan/invoice-proforma/print/:nomor",
            name: "InvoiceProformaPrint",
            component: () =>
                import("@/views/penjualan/InvoiceProformaPrintView.vue"),
            meta: {
                title: "Cetak Invoice Proforma",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/invoice-tak-normal",
            name: "InvoiceTakNormalBrowse",
            component: () =>
                import("@/views/penjualan/InvoiceTakNormalView.vue"),
            meta: {
                title: "Invoice Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "158",
            },
        },
        {
            path: "/penjualan/invoice-tak-normal/create",
            name: "InvoiceTakNormalFormCreate",
            component: () =>
                import("@/views/penjualan/InvoiceTakNormalFormView.vue"),
            meta: {
                title: "Tambah Invoice Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "158",
                browseRoute: "InvoiceTakNormalBrowse",
            },
        },
        {
            path: "/penjualan/invoice-tak-normal/edit/:nomor",
            name: "InvoiceTakNormalFormEdit",
            component: () =>
                import("@/views/penjualan/InvoiceTakNormalFormView.vue"),
            meta: {
                title: "Ubah Invoice Tak Normal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "158",
                browseRoute: "InvoiceTakNormalBrowse",
            },
        },
        {
            path: "/penjualan/invoice-tak-normal/print",
            name: "InvoiceTakNormalPrint",
            component: () =>
                import("@/views/penjualan/InvoiceTakNormalPrintView.vue"),
            meta: {
                title: "Cetak Invoice Tak Normal",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/cetak-kuitansi",
            name: "CetakKuitansiBrowse",
            component: () => import("@/views/penjualan/CetakKuitansiView.vue"),
            meta: {
                title: "Cetak Kuitansi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1317",
            },
        },
        {
            path: "/penjualan/cetak-kuitansi/create",
            name: "CetakKuitansiFormCreate",
            component: () =>
                import("@/views/penjualan/CetakKuitansiFormView.vue"),
            meta: {
                title: "Cetak Kuitansi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1317",
                browseRoute: "CetakKuitansiBrowse",
            },
        },
        {
            path: "/penjualan/cetak-kuitansi/print",
            name: "CetakKuitansiPrint",
            component: () =>
                import("@/views/penjualan/CetakKuitansiPrintView.vue"),
            meta: {
                title: "Cetak Kuitansi",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/cetak-faktur-pajak",
            name: "CetakFakturPajakBrowse",
            component: () =>
                import("@/views/penjualan/CetakFakturPajakView.vue"),
            meta: {
                title: "Cetak Faktur Pajak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "159",
            },
        },
        {
            path: "/penjualan/cetak-faktur-pajak/print",
            name: "CetakFakturPajakPrint",
            component: () =>
                import("@/views/penjualan/CetakFakturPajakPrintView.vue"),
            meta: {
                title: "Cetak Faktur Pajak",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/export-csv-pajak",
            name: "ExportCsvPajakBrowse",
            component: () => import("@/views/penjualan/ExportCsvPajakView.vue"),
            meta: {
                title: "Export CSV ke Faktur Pajak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "160",
            },
        },
        {
            path: "/penjualan/map",
            name: "MapBrowse",
            component: () => import("@/views/penjualan/MapView.vue"),
            meta: {
                title: "Memo Approval Produk (MAP)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "162",
            },
        },
        {
            path: "/penjualan/map/form",
            name: "MapFormCreate",
            component: () => import("@/views/penjualan/MapFormView.vue"),
            meta: {
                title: "Tambah MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "162",
            },
        },
        {
            path: "/penjualan/map/form/:nomor",
            name: "MapFormEdit",
            component: () => import("@/views/penjualan/MapFormView.vue"),
            meta: {
                title: "Edit MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "162",
            },
        },
        {
            path: "/penjualan/map/print/:nomor",
            name: "MapPrintView",
            component: () => import("@/views/penjualan/MapPrintView.vue"),
            meta: {
                title: "Cetak MAP",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/sj-map",
            name: "SjMapBrowse",
            component: () => import("@/views/penjualan/SjMapView.vue"),
            meta: {
                title: "Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "163",
            },
        },
        {
            path: "/penjualan/sj-map/create",
            name: "SjMapCreate",
            component: () => import("@/views/penjualan/SjMapFormView.vue"),
            meta: {
                title: "Buat Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "163",
                browseRoute: "SjMapBrowse",
            },
        },
        {
            path: "/penjualan/sj-map/edit/:nomor",
            name: "SjMapEdit",
            component: () => import("@/views/penjualan/SjMapFormView.vue"),
            meta: {
                title: "Ubah Surat Jalan MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "163",
                browseRoute: "SjMapBrowse",
            },
        },
        {
            path: "/penjualan/sj-map/print/:nomor",
            name: "SjMapPrint",
            component: () => import("@/views/penjualan/SjMapPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan MAP",
                layout: "BlankLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/penjualan/update-sj-map",
            name: "UpdateSjMapBrowse",
            component: () => import("@/views/penjualan/UpdateSjMapView.vue"),
            meta: {
                title: "Update Status SJ Memo",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "164",
            },
        },
        {
            path: "/penjualan/insentif",
            name: "InsentifBrowse",
            component: () => import("@/views/penjualan/InsentifView.vue"),
            meta: {
                title: "Insentif",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "167",
            },
        },
        {
            path: "/penjualan/insentif/form",
            name: "InsentifFormCreate",
            component: () => import("@/views/penjualan/InsentifFormView.vue"),
            meta: {
                title: "Tambah Insentif",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "167",
            },
        },
        // {
        //   path: "/penjualan/insentif/print/:nomor",
        //   name: "InsentifPrintView",
        //   component: () => import("@/views/penjualan/InsentifPrintView.vue"),
        //   meta: {
        //     title: "Cetak Insentif",
        //     layout: "BlankLayout",
        //     requiresAuth: true,
        //   },
        // },

        {
            path: "/penjualan/jadwal-kirim",
            name: "JadwalKirimBrowse",
            component: () => import("@/views/penjualan/JadwalKirimView.vue"),
            meta: {
                title: "Jadwal Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
            },
        },
        {
            path: "/penjualan/jadwal-kirim/create",
            name: "JadwalKirimCreate",
            component: () =>
                import("@/views/penjualan/JadwalKirimFormView.vue"),
            meta: {
                title: "Tambah Jadwal Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
                browseRoute: "JadwalKirimBrowse",
            },
        },
        {
            path: "/penjualan/jadwal-kirim/edit/:nomor",
            name: "JadwalKirimEdit",
            component: () =>
                import("@/views/penjualan/JadwalKirimFormView.vue"),
            meta: {
                title: "Ubah Jadwal Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "119",
                browseRoute: "JadwalKirimBrowse",
            },
        },
        {
            path: "/penjualan/jadwal-kirim/print",
            name: "JadwalKirimPrint",
            component: () =>
                import("@/views/penjualan/JadwalKirimPrintView.vue"),
            meta: {
                title: "Cetak Jadwal Kirim",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "119",
            },
        },
        // ── GA (General Affairs) ──────────────────────────────────────────
        {
            path: "/ga/master-kendaraan",
            name: "GaMasterKendaraan",
            component: () => import("@/views/ga/MasterKendaraanView.vue"),
            meta: {
                title: "Master Kendaraan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "601",
            },
        },
        {
            path: "/ga/master-kendaraan/create",
            name: "GaMasterKendaraanCreate",
            component: () => import("@/views/ga/KendaraanFormView.vue"),
            meta: {
                title: "Tambah Kendaraan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "601",
                browseRoute: "GaMasterKendaraan",
            },
        },
        {
            path: "/ga/master-kendaraan/edit/:nopol",
            name: "GaMasterKendaraanEdit",
            component: () => import("@/views/ga/KendaraanFormView.vue"),
            meta: {
                title: "Ubah Kendaraan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "601",
                browseRoute: "GaMasterKendaraan",
            },
        },
        {
            path: "/ga/master-pengguna",
            name: "GaMasterPengguna",
            component: () => import("@/views/ga/MasterPenggunaView.vue"),
            meta: {
                title: "Master Pengguna",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "602",
            },
        },
        {
            path: "/ga/master-pengguna/create",
            name: "GaMasterPenggunaCreate",
            component: () => import("@/views/ga/PenggunaFormView.vue"),
            meta: {
                title: "Tambah Pengguna",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "602",
                browseRoute: "GaMasterPengguna",
            },
        },
        {
            path: "/ga/master-pengguna/edit/:kode",
            name: "GaMasterPenggunaEdit",
            component: () => import("@/views/ga/PenggunaFormView.vue"),
            meta: {
                title: "Ubah Pengguna",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "602",
                browseRoute: "GaMasterPengguna",
            },
        },
        {
            path: "/ga/perawatan",
            name: "GaPerawatan",
            component: () => import("@/views/ga/PerawatanView.vue"),
            meta: {
                title: "Perawatan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "611",
            },
        },
        {
            path: "/ga/perawatan/create",
            name: "GaPerawatanCreate",
            component: () => import("@/views/ga/PerawatanFormView.vue"),
            meta: {
                title: "Tambah Perawatan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "611",
                browseRoute: "GaPerawatan",
            },
        },
        {
            path: "/ga/perawatan/edit/:nomor",
            name: "GaPerawatanEdit",
            component: () => import("@/views/ga/PerawatanFormView.vue"),
            meta: {
                title: "Ubah Perawatan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "611",
                browseRoute: "GaPerawatan",
            },
        },
        {
            path: "/ga/ambil-voucher",
            name: "GaAmbilVoucher",
            component: () => import("@/views/ga/AmbilVoucherView.vue"),
            meta: {
                title: "Ambil Voucher",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "613",
            },
        },
        {
            path: "/ga/ambil-voucher/create",
            name: "GaAmbilVoucherCreate",
            component: () => import("@/views/ga/AmbilVoucherFormView.vue"),
            meta: {
                title: "Tambah Ambil Voucher",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "613",
                browseRoute: "GaAmbilVoucher",
            },
        },
        {
            path: "/ga/ambil-voucher/edit/:kode/:id",
            name: "GaAmbilVoucherEdit",
            component: () => import("@/views/ga/AmbilVoucherFormView.vue"),
            meta: {
                title: "Ubah Ambil Voucher",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "613",
                browseRoute: "GaAmbilVoucher",
            },
        },
        {
            path: "/ga/permintaan-driver",
            name: "PermintaanDriverBrowse",
            component: () =>
                import("@/views/ga/permintaan-driver/PermintaanDriverView.vue"),
            meta: {
                title: "Permintaan Driver",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "612",
            },
        },
        {
            path: "/ga/permintaan-driver/create",
            name: "PermintaanDriverCreate",
            component: () =>
                import("@/views/ga/permintaan-driver/PermintaanDriverFormView.vue"),
            meta: {
                title: "Tambah Permintaan Driver",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "612",
                browseRoute: "PermintaanDriverBrowse",
            },
        },
        {
            path: "/ga/permintaan-driver/edit/:nomor",
            name: "PermintaanDriverEdit",
            component: () =>
                import("@/views/ga/permintaan-driver/PermintaanDriverFormView.vue"),
            meta: {
                title: "Ubah Permintaan Driver",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "612",
                browseRoute: "PermintaanDriverBrowse",
            },
        },
        {
            path: "/ga/permintaan-driver/print/:nomor",
            name: "PermintaanDriverPrint",
            component: () =>
                import("@/views/ga/permintaan-driver/PermintaanDriverPrintView.vue"),
            meta: {
                title: "Cetak Surat Jalan Permintaan Driver",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "612",
            },
        },
        {
            path: "/ga/laporan-pengajuan-perbaikan",
            name: "GaLaporanPengajuanPerbaikan",
            component: () =>
                import("@/views/ga/LaporanPengajuanPerbaikanView.vue"),
            meta: {
                title: "Laporan Pengajuan Perbaikan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "621",
            },
        },
        {
            path: "/ga/laporan-pengajuan",
            redirect: "/ga/laporan-pengajuan-perbaikan",
        },
        {
            path: "/ga/laporan-perbaikan",
            redirect: "/ga/laporan-pengajuan-perbaikan",
        },

        // Redirect rute lama penjualan/permintaan-driver ke ga/permintaan-driver
        {
            path: "/penjualan/permintaan-driver",
            redirect: "/ga/permintaan-driver",
        },
        {
            path: "/penjualan/permintaan-driver/create",
            redirect: "/ga/permintaan-driver/create",
        },
        {
            path: "/penjualan/permintaan-driver/edit/:nomor",
            redirect: (to) => `/ga/permintaan-driver/edit/${to.params.nomor}`,
        },
        {
            path: "/penjualan/permintaan-driver/print/:nomor",
            redirect: (to) => `/ga/permintaan-driver/print/${to.params.nomor}`,
        },

        // ── Piutang ───────────────────────────────────────────────────
        {
            path: "/piutang/penerimaan/giro",
            name: "PenerimaanGiro",
            component: () => import("@/views/piutang/penerimaan/GiroView.vue"),
            meta: {
                title: "Penerimaan Giro",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "251",
            },
        },
        {
            path: "/piutang/penerimaan/giro/create",
            name: "PenerimaanGiroCreate",
            component: () =>
                import("@/views/piutang/penerimaan/GiroFormView.vue"),
            meta: {
                title: "Tambah Penerimaan Giro",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "251",
            },
        },
        {
            path: "/piutang/penerimaan/giro/edit/:nomor",
            name: "PenerimaanGiroEdit",
            component: () =>
                import("@/views/piutang/penerimaan/GiroFormView.vue"),
            meta: {
                title: "Ubah Penerimaan Giro",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "251",
            },
        },
        {
            path: "/piutang/penerimaan/cash",
            name: "PenerimaanCash",
            component: () => import("@/views/piutang/penerimaan/CashView.vue"),
            meta: {
                title: "Penerimaan Cash",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "252",
            },
        },
        {
            path: "/piutang/penerimaan/cash/create",
            name: "PenerimaanCashCreate",
            component: () =>
                import("@/views/piutang/penerimaan/CashFormView.vue"),
            meta: {
                title: "Tambah Penerimaan Cash",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "252",
            },
        },
        {
            path: "/piutang/penerimaan/cash/edit/:nomor",
            name: "PenerimaanCashEdit",
            component: () =>
                import("@/views/piutang/penerimaan/CashFormView.vue"),
            meta: {
                title: "Ubah Penerimaan Cash",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "252",
            },
        },
        {
            path: "/piutang/penerimaan/transfer",
            name: "PenerimaanTransfer",
            component: () =>
                import("@/views/piutang/penerimaan/TransferView.vue"),
            meta: {
                title: "Penerimaan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "253",
            },
        },
        {
            path: "/piutang/penerimaan/transfer/create",
            name: "PenerimaanTransferCreate",
            component: () =>
                import("@/views/piutang/penerimaan/TransferFormView.vue"),
            meta: {
                title: "Tambah Penerimaan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "253",
            },
        },
        {
            path: "/piutang/penerimaan/transfer/edit/:nomor",
            name: "PenerimaanTransferEdit",
            component: () =>
                import("@/views/piutang/penerimaan/TransferFormView.vue"),
            meta: {
                title: "Ubah Penerimaan Transfer",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "253",
            },
        },
        {
            path: "/piutang/penerimaan/potongan",
            name: "PenerimaanPotongan",
            component: () =>
                import("@/views/piutang/penerimaan/PotonganView.vue"),
            meta: {
                title: "Penerimaan Potongan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "254",
            },
        },
        {
            path: "/piutang/penerimaan/potongan/create",
            name: "PenerimaanPotonganCreate",
            component: () =>
                import("@/views/piutang/penerimaan/PotonganFormView.vue"),
            meta: {
                title: "Tambah Penerimaan Potongan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "254",
            },
        },
        {
            path: "/piutang/penerimaan/potongan/edit/:nomor",
            name: "PenerimaanPotonganEdit",
            component: () =>
                import("@/views/piutang/penerimaan/PotonganFormView.vue"),
            meta: {
                title: "Ubah Penerimaan Potongan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "254",
            },
        },
        {
            path: "/piutang/pelunasan",
            name: "PelunasanPiutangBrowse",
            component: () => import("@/views/piutang/PelunasanView.vue"),
            meta: {
                title: "Pelunasan Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "255",
            },
        },
        {
            path: "/piutang/pelunasan/create",
            name: "PelunasanPiutangCreate",
            component: () => import("@/views/piutang/PelunasanFormView.vue"),
            meta: {
                title: "Input Pelunasan Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "255", // Tetap menggunakan menuId parent agar hak akses sinkron
                browseRoute: "PelunasanPiutangBrowse", // Untuk tombol back useForm
            },
        },
        {
            path: "/piutang/pelunasan/edit/:nomor",
            name: "PelunasanPiutangEdit",
            component: () => import("@/views/piutang/PelunasanFormView.vue"),
            meta: {
                title: "Ubah Pelunasan Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "255",
                browseRoute: "PelunasanPiutangBrowse",
            },
        },
        {
            path: "/piutang/pelunasan/print/:nomor",
            name: "PelunasanPiutangPrint",
            component: () => import("@/views/piutang/PelunasanPrintView.vue"),
            meta: {
                title: "Cetak Pelunasan Piutang",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "255",
            },
        },
        {
            path: "/piutang/pengajuan-dana",
            name: "PengajuanDanaBrowse",
            component: () => import("@/views/piutang/PengajuanDanaView.vue"),
            meta: {
                title: "Pengajuan Dana",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "177",
            },
        },
        {
            path: "/piutang/pengajuan-dana/create",
            name: "PengajuanDanaCreate",
            component: () =>
                import("@/views/piutang/PengajuanDanaFormView.vue"),
            meta: {
                title: "Tambah Pengajuan Dana",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "177",
                browseRoute: "PengajuanDanaBrowse",
            },
        },
        {
            path: "/piutang/pengajuan-dana/edit/:nomor",
            name: "PengajuanDanaEdit",
            component: () =>
                import("@/views/piutang/PengajuanDanaFormView.vue"),
            meta: {
                title: "Ubah Pengajuan Dana",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "177",
                browseRoute: "PengajuanDanaBrowse",
            },
        },
        {
            path: "/piutang/pengajuan-dana/print/:nomor",
            name: "PengajuanDanaPrint",
            component: () =>
                import("@/views/piutang/PengajuanDanaPrintView.vue"),
            meta: {
                title: "Cetak Pengajuan Dana",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "177",
            },
        },
        {
            path: "/piutang/pengajuan-dana/print-half/:nomor",
            name: "PengajuanDanaPrintHalf",
            component: () =>
                import("@/views/piutang/PengajuanDanaPrintHalfView.vue"),
            meta: {
                title: "Cetak Pengajuan Dana (1/2 A4)",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "177",
            },
        },
        {
            path: "/piutang/bkm",
            name: "BkmBrowse",
            component: () => import("@/views/piutang/BkmView.vue"),
            meta: {
                title: "Bukti Kas Masuk (BKM)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "952",
            },
        },
        {
            path: "/piutang/bkm/create",
            name: "BkmCreate",
            component: () => import("@/views/piutang/BkmFormView.vue"),
            meta: {
                title: "Tambah BKM",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "952",
                browseRoute: "BkmBrowse",
            },
        },
        {
            path: "/piutang/bkm/edit/:nomor",
            name: "BkmEdit",
            component: () => import("@/views/piutang/BkmFormView.vue"),
            meta: {
                title: "Ubah BKM",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "952",
                browseRoute: "BkmBrowse",
            },
        },
        {
            path: "/piutang/bkm/print/:nomor",
            name: "BkmPrint",
            component: () => import("@/views/piutang/BkmPrintView.vue"),
            meta: {
                title: "Cetak BKM",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "952",
            },
        },
        {
            path: "/piutang/bkk",
            name: "BkkBrowse",
            component: () => import("@/views/piutang/BkkView.vue"),
            meta: {
                title: "Bukti Kas Keluar (BKK)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "953",
            },
        },
        {
            path: "/piutang/bkk/create",
            name: "BkkCreate",
            component: () => import("@/views/piutang/BkkFormView.vue"),
            meta: {
                title: "Tambah BKK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "953",
                browseRoute: "BkkBrowse",
            },
        },
        {
            path: "/piutang/bkk/edit/:nomor",
            name: "BkkEdit",
            component: () => import("@/views/piutang/BkkFormView.vue"),
            meta: {
                title: "Ubah BKK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "953",
                browseRoute: "BkkBrowse",
            },
        },
        {
            path: "/piutang/bkk/print/:nomor",
            name: "BkkPrint",
            component: () => import("@/views/piutang/BkkPrintView.vue"),
            meta: {
                title: "Cetak BKK",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "953",
            },
        },
        {
            path: "/piutang/bbm",
            name: "BbmBrowse",
            component: () => import("@/views/piutang/BbmView.vue"),
            meta: {
                title: "Bukti Bank Masuk (BBM)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "954",
            },
        },
        {
            path: "/piutang/bbm/create",
            name: "BbmCreate",
            component: () => import("@/views/piutang/BbmFormView.vue"),
            meta: {
                title: "Tambah BBM",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "954",
                browseRoute: "BbmBrowse",
            },
        },
        {
            path: "/piutang/bbm/edit/:nomor",
            name: "BbmEdit",
            component: () => import("@/views/piutang/BbmFormView.vue"),
            meta: {
                title: "Ubah BBM",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "954",
                browseRoute: "BbmBrowse",
            },
        },
        {
            path: "/piutang/bbm/print/:nomor",
            name: "BbmPrint",
            component: () => import("@/views/piutang/BbmPrintView.vue"),
            meta: {
                title: "Cetak BBM",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "954",
            },
        },
        {
            path: "/piutang/bbk",
            name: "BbkBrowse",
            component: () => import("@/views/piutang/BbkView.vue"),
            meta: {
                title: "Bukti Bank Keluar (BBK)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "955",
            },
        },
        {
            path: "/piutang/bbk/create",
            name: "BbkCreate",
            component: () => import("@/views/piutang/BbkFormView.vue"),
            meta: {
                title: "Tambah BBK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "955",
                browseRoute: "BbkBrowse",
            },
        },
        {
            path: "/piutang/bbk/edit/:nomor",
            name: "BbkEdit",
            component: () => import("@/views/piutang/BbkFormView.vue"),
            meta: {
                title: "Ubah BBK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "955",
                browseRoute: "BbkBrowse",
            },
        },
        {
            path: "/piutang/bbk/print/:nomor",
            name: "BbkPrint",
            component: () => import("@/views/piutang/BbkPrintView.vue"),
            meta: {
                title: "Cetak BBK",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "955",
            },
        },
        {
            path: "/piutang/klaim-kas-kecil",
            name: "KlaimKasKecilBrowse",
            component: () => import("@/views/piutang/KlaimKasKecilView.vue"),
            meta: {
                title: "Klaim Kas Kecil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "971",
            },
        },
        {
            path: "/piutang/klaim-kas-kecil/create",
            name: "KlaimKasKecilCreate",
            component: () =>
                import("@/views/piutang/KlaimKasKecilFormView.vue"),
            meta: {
                title: "Tambah Klaim Kas Kecil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "971",
                browseRoute: "KlaimKasKecilBrowse",
            },
        },
        {
            path: "/piutang/klaim-kas-kecil/edit/:nomor",
            name: "KlaimKasKecilEdit",
            component: () =>
                import("@/views/piutang/KlaimKasKecilFormView.vue"),
            meta: {
                title: "Ubah Klaim Kas Kecil",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "971",
                browseRoute: "KlaimKasKecilBrowse",
            },
        },
        {
            path: "/piutang/klaim-kas-kecil/print/:nomor",
            name: "KlaimKasKecilPrint",
            component: () =>
                import("@/views/piutang/KlaimKasKecilPrintView.vue"),
            meta: {
                title: "Cetak Klaim Kas Kecil",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "971",
            },
        },
        {
            path: "/piutang/jurnal-umum",
            name: "JurnalUmumBrowse",
            component: () => import("@/views/piutang/JurnalUmumView.vue"),
            meta: {
                title: "Jurnal Umum",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "956",
            },
        },
        {
            path: "/piutang/jurnal-umum/create",
            name: "JurnalUmumCreate",
            component: () => import("@/views/piutang/JurnalUmumFormView.vue"),
            meta: {
                title: "Tambah Jurnal Umum",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "956",
                browseRoute: "JurnalUmumBrowse",
            },
        },
        {
            path: "/piutang/jurnal-umum/edit/:nomor",
            name: "JurnalUmumEdit",
            component: () => import("@/views/piutang/JurnalUmumFormView.vue"),
            meta: {
                title: "Ubah Jurnal Umum",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "956",
                browseRoute: "JurnalUmumBrowse",
            },
        },
        {
            path: "/piutang/rekonsiliasi-bank",
            name: "RekonsiliasiBankBrowse",
            component: () => import("@/views/piutang/RekonsiliasiBankView.vue"),
            meta: {
                title: "Rekonsiliasi Bank",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "957",
            },
        },
        {
            path: "/piutang/terima-setoran",
            name: "TerimaSetoranBrowse",
            component: () => import("@/views/piutang/TerimaSetoranView.vue"),
            meta: {
                title: "Terima Setoran Kasir",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "959",
            },
        },
        {
            path: "/piutang/terima-setoran/form/:nomor",
            name: "TerimaSetoranForm",
            component: () =>
                import("@/views/piutang/TerimaSetoranFormView.vue"),
            meta: {
                title: "Terima Setoran Kasir",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "959",
                browseRoute: "TerimaSetoranBrowse",
            },
        },
        {
            path: "/piutang/rekap-pembayaran",
            name: "RekapPembayaranBrowse",
            component: () => import("@/views/piutang/RekapPembayaranView.vue"),
            meta: {
                title: "Rekap Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "970",
            },
        },
        {
            path: "/piutang/rekap-pembayaran/create",
            name: "RekapPembayaranCreate",
            component: () =>
                import("@/views/piutang/RekapPembayaranFormView.vue"),
            meta: {
                title: "Tambah Rekap Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "970",
                browseRoute: "RekapPembayaranBrowse",
            },
        },
        {
            path: "/piutang/rekap-pembayaran/edit/:nomor",
            name: "RekapPembayaranEdit",
            component: () =>
                import("@/views/piutang/RekapPembayaranFormView.vue"),
            meta: {
                title: "Ubah Rekap Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "970",
                browseRoute: "RekapPembayaranBrowse",
            },
        },
        {
            path: "/piutang/rekap-pembayaran/print/:nomor",
            name: "RekapPembayaranPrint",
            component: () =>
                import("@/views/piutang/RekapPembayaranPrintView.vue"),
            meta: {
                title: "Cetak Rekap Pembayaran",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "970",
            },
        },
        {
            path: "/piutang/voucher-pembayaran",
            name: "VoucherPembayaranBrowse",
            component: () =>
                import("@/views/piutang/VoucherPembayaranView.vue"),
            meta: {
                title: "Voucher Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "201",
            },
        },
        {
            path: "/piutang/voucher-pembayaran/create",
            name: "VoucherPembayaranCreate",
            component: () =>
                import("@/views/piutang/VoucherPembayaranFormView.vue"),
            meta: {
                title: "Tambah Voucher Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "201",
                browseRoute: "VoucherPembayaranBrowse",
            },
        },
        {
            path: "/piutang/voucher-pembayaran/edit/:nomor",
            name: "VoucherPembayaranEdit",
            component: () =>
                import("@/views/piutang/VoucherPembayaranFormView.vue"),
            meta: {
                title: "Ubah Voucher Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "201",
                browseRoute: "VoucherPembayaranBrowse",
            },
        },
        {
            path: "/piutang/voucher-pembayaran/print/:nomor",
            name: "VoucherPembayaranPrint",
            component: () =>
                import("@/views/piutang/VoucherPembayaranPrintView.vue"),
            meta: {
                title: "Cetak Voucher Pembayaran",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "201",
            },
        },

        // ── Laporan ───────────────────────────────────────────────────
        {
            path: "/laporan/gudang-garmen/stok-bahan-barcode",
            name: "LapStokBahanBarcode",
            component: () =>
                import("@/views/laporan/gudang-garmen/LaporanStokBahanBarcodeView.vue"),
            meta: {
                title: "Laporan Stok Bahan Barcode",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "501",
            },
        },
        {
            path: "/laporan/gudang-garmen/kartu-stok-bahan",
            name: "LapKartuStokBahan",
            component: () =>
                import("@/views/laporan/gudang-garmen/KartuStokBahanView.vue"),
            meta: {
                title: "Kartu Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "502",
            },
        },
        {
            path: "/laporan/gudang-garmen/mutasi-stok-bahan",
            name: "LapMutasiStokBahan",
            component: () =>
                import("@/views/laporan/gudang-garmen/MutasiStokBahanView.vue"),
            meta: {
                title: "Mutasi Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "505",
            },
        },
        {
            path: "/laporan/gudang-garmen/stok-acc-vs-mka",
            name: "LapStokAccVsMka",
            component: () =>
                import("@/views/laporan/gudang-garmen/StokAccVsMkaView.vue"),
            meta: {
                title: "Laporan Stok Accesories vs MKA",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "569",
            },
        },
        {
            path: "/laporan/gudang-garmen/monitoring-makloon",
            name: "LapMonitoringMakloon",
            component: () =>
                import("@/views/laporan/gudang-garmen/MonitoringMakloonView.vue"),
            meta: {
                title: "Monitoring Status & Stock Transaksi Maklon",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "572",
            },
        },
        {
            path: "/laporan/gudang-garmen/stok-dc",
            name: "LapStokDc",
            component: () =>
                import("@/views/laporan/gudang-garmen/StokDcView.vue"),
            meta: {
                title: "Laporan Stok Gudang DC",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "570",
            },
        },
        {
            path: "/laporan/gudang-garmen/stok-barang-jadi",
            name: "LapStokBarangJadi",
            component: () =>
                import("@/views/laporan/gudang-garmen/StokBarangJadiView.vue"),
            meta: {
                title: "Laporan Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "506",
            },
        },
        {
            path: "/laporan/gudang-garmen/stok-fg",
            name: "LapStokFg",
            component: () =>
                import("@/views/laporan/gudang-garmen/StokFgView.vue"),
            meta: {
                title: "Laporan Stok Gudang Finished Goods",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "976",
            },
        },
        {
            path: "/laporan/gudang-garmen/kartu-stok-barangjadi",
            name: "LapKartuStokBarangJadi",
            component: () =>
                import("@/views/laporan/gudang-garmen/KartuStokBarangJadiView.vue"),
            meta: {
                title: "Kartu Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "507",
            },
        },
        {
            path: "/laporan/gudang-garmen/mutasi-stok-barang-jadi",
            name: "LapMutasiStokBarangJadi",
            component: () =>
                import("@/views/laporan/gudang-garmen/MutasiStokBarangJadiView.vue"),
            meta: {
                title: "Mutasi Stok Barang Jadi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "508",
            },
        },
        {
            path: "/laporan/gudang-garmen/realisasi-keluar-bahan",
            name: "LapRealisasiKeluarBahan",
            component: () =>
                import("@/views/laporan/gudang-garmen/RealisasiKeluarBahanView.vue"),
            meta: {
                title: "Laporan Realisasi Keluar Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "529",
            },
        },
        {
            path: "/laporan/gudang-garmen/umur-stok-bahan",
            name: "LapUmurStokBahan",
            component: () =>
                import("@/views/laporan/gudang-garmen/UmurStokBahanView.vue"),
            meta: {
                title: "Laporan Umur Stok Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "530",
            },
        },
        {
            path: "/laporan/gudang-garmen/standart-babaran-vs-realisasi",
            name: "LapStandartBabaranVsRealisasi",
            component: () =>
                import("@/views/laporan/gudang-garmen/StandartBabaranVsRealisasiView.vue"),
            meta: {
                title: "Standart Babaran vs Realisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "509",
            },
        },
        {
            path: "/laporan/gudang-garmen/kartu-stok-barang",
            name: "LapKartuStokBarang",
            component: () =>
                import("@/views/laporan/gudang-garmen/KartuStokBarangView.vue"),
            meta: {
                title: "Kartu Stok Barang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "503",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-belum-mkb",
            name: "LapSpkBelumMkb",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkBelumMkbView.vue"),
            meta: {
                title: "Laporan SO Belum Ada MKB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "510",
            },
        },
        {
            path: "/laporan/gudang-garmen/po-bahan-vs-mkb",
            name: "LapPoBahanVsMkb",
            component: () =>
                import("@/views/laporan/gudang-garmen/PoBahanVsMkbView.vue"),
            meta: {
                title: "PO Bahan vs MKB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "511",
            },
        },
        {
            path: "/laporan/gudang-garmen/po-bahan-vs-bpb",
            name: "LapPoBahanVsBpb",
            component: () =>
                import("@/views/laporan/gudang-garmen/PoBahanVsBpbView.vue"),
            meta: {
                title: "PO Bahan vs BPB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "512",
            },
        },
        {
            path: "/laporan/gudang-garmen/poj-vs-bpj",
            name: "LapPojVsBpj",
            component: () =>
                import("@/views/laporan/gudang-garmen/PojVsBpjView.vue"),
            meta: {
                title: "Laporan PO Jasa vs BPB Jasa",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "513",
            },
        },
        {
            path: "/laporan/gudang-garmen/outstanding-po-mitra",
            name: "LapOutstandingPoMitra",
            component: () =>
                import("@/views/laporan/gudang-garmen/OutstandingPoMitraView.vue"),
            meta: {
                title: "Laporan Outstanding PO Mitra",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "514",
            },
        },
        {
            path: "/laporan/gudang-garmen/realisasi-minta-bahan",
            name: "LapRealisasiMintaBahan",
            component: () =>
                import("@/views/laporan/gudang-garmen/RealisasiMintaBahanView.vue"),
            meta: {
                title: "Realisasi Minta Bahan (Sisa/Belum Potong)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "515",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-dtf-belum-po",
            name: "LapSpkDtfBelumPo",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkDtfBelumPoView.vue"),
            meta: {
                title: "SPK DTF Belum PO DTF",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "516",
            },
        },
        {
            path: "/laporan/gudang-garmen/realisasi-minta-vs-lhk-cutt",
            name: "LapRealisasiMintaVsLhkCutt",
            component: () =>
                import("@/views/laporan/gudang-garmen/RealisasiMintaVsLhkCuttView.vue"),
            meta: {
                title: "Realisasi Minta Bahan vs LHK Cutting",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "568",
            },
        },
        {
            path: "/laporan/gudang-garmen/spkv-realisasiv-lhkcutt",
            name: "LapSpkVsRealisasiVsLhkCutt",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkVsRealisasiVsLhkCuttView.vue"),
            meta: {
                title: "SPK vs Realisasi Permintaan vs LHK Cutting",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "517",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-vs-stbj-vs-sj",
            name: "LapSpkVsStbjVsSj",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkVsStbjVsSjView.vue"),
            meta: {
                title: "SPK vs STBJ vs SJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "518",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-mkb-vs-po-bpb",
            name: "LapSpkMkbVsPoBpb",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkMkbVsPoBpbView.vue"),
            meta: {
                title: "SPK MKB vs PO BPB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "519",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-vs-po",
            name: "LapSpkVsPo",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkVsPoView.vue"),
            meta: {
                title: "SPK vs PO",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "520",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-vs-bpb",
            name: "LapSpkVsBpb",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkVsBpbView.vue"),
            meta: {
                title: "SPK vs BPB",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "521",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-vs-bpb-non-po",
            name: "LapSpkVsBpbNonPo",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkVsBpbNonPoView.vue"),
            meta: {
                title: "SPK vs BPB Non PO",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "522",
            },
        },
        {
            path: "/laporan/gudang-garmen/spk-close-stbj",
            name: "LapSpkCloseStbj",
            component: () =>
                import("@/views/laporan/gudang-garmen/SpkCloseStbjView.vue"),
            meta: {
                title: "SPK Close STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "523",
            },
        },
        {
            path: "/laporan/gudang-garmen/mutasi-prod-detail",
            name: "LapMutasiProdDetail",
            component: () =>
                import("@/views/laporan/gudang-garmen/LaporanMutasiProduksiView.vue"),
            meta: {
                title: "Laporan Mutasi Produksi Detail",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "524",
            },
        },
        {
            path: "/laporan/gudang-garmen/kekurangan-produksi",
            name: "LapKekuranganProduksi",
            component: () =>
                import("@/views/laporan/gudang-garmen/KekuranganProduksiView.vue"),
            meta: {
                title: "Laporan Kekurangan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "525",
            },
        },
        {
            path: "/laporan/gudang-garmen/lap-outstanding-spk",
            name: "LapOutstandingSpk",
            component: () =>
                import("@/views/laporan/gudang-garmen/OutstandingSpkView.vue"),
            meta: {
                title: "Laporan Outstanding SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "526",
            },
        },
        {
            path: "/laporan/gudang-garmen/browse-spk",
            name: "LapBrowseSpk",
            component: () =>
                import("@/views/laporan/gudang-garmen/BrowseSpkView.vue"),
            meta: {
                title: "Browse SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "527",
            },
        },
        {
            path: "/laporan/gudang-garmen/browse-map",
            name: "LapBrowseMap",
            component: () =>
                import("@/views/laporan/gudang-garmen/BrowseMapView.vue"),
            meta: {
                title: "Browse MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "528",
            },
        },

        {
            path: "/laporan/produksi-garmen/monitoring-proof",
            name: "LapMonitoringProof",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringProofView.vue"),
            meta: {
                title: "Laporan Monitoring Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "553",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-produksi",
            name: "LapMonitoringProduksi",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringProduksiView.vue"),
            meta: {
                title: "Laporan Monitoring Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "554",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-kurang-prod",
            name: "LapMonitoringKekuranganProduksi",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringKekuranganProduksiView.vue"),
            meta: {
                title: "Laporan Monitoring Kekurangan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "555",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-kurang-prod-jahit",
            name: "LapMonitoringKekuranganProduksiJahit",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringKekuranganProduksiJahitView.vue"),
            meta: {
                title: "Monitoring Kekurangan Produksi (Jahit/Line)",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "961",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-kurang-prodv2",
            name: "LapMonitoringKekuranganProduksiV2",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringKekuranganProduksiV2View.vue"),
            meta: {
                title: "Laporan Monitoring Kekurangan Produksi v2",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "556",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-bhn-datang",
            name: "LapMonitoringKedatanganBahan",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringKedatanganBahanView.vue"),
            meta: {
                title: "Laporan Monitoring Kedatangan Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "557",
            },
        },
        {
            path: "/laporan/produksi-garmen/outstanding-bordir",
            name: "LapOutstandingBordir",
            component: () =>
                import("@/views/laporan/produksi-garmen/OutstandingBordirView.vue"),
            meta: {
                title: "Outstanding Bordir",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "558",
            },
        },
        {
            path: "/laporan/produksi-garmen/std-babaran-proof",
            name: "LapStdBabaranProof",
            component: () =>
                import("@/views/laporan/produksi-garmen/StdBabaranProofView.vue"),
            meta: {
                title: "Laporan Standar Babaran Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "559",
            },
        },
        {
            path: "/laporan/produksi-garmen/study-time-proof-jahit",
            name: "LapStudyTimeProofJahit",
            component: () =>
                import("@/views/laporan/produksi-garmen/StudyTimeProofJahitView.vue"),
            meta: {
                title: "Laporan Study Time Proof Jahit",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "560",
            },
        },
        {
            path: "/laporan/produksi-garmen/study-time-proof-cetak",
            name: "LapStudyTimeProofCetak",
            component: () =>
                import("@/views/laporan/produksi-garmen/StudyTimeProofCetakView.vue"),
            meta: {
                title: "Laporan Study Time Proof Cetak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "561",
            },
        },
        {
            path: "/laporan/produksi-garmen/study-time-proof-bordir",
            name: "LapStudyTimeProofBordir",
            component: () =>
                import("@/views/laporan/produksi-garmen/StudyTimeProofBordirView.vue"),
            meta: {
                title: "Laporan Study Time Proof Bordir",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "562",
            },
        },
        {
            path: "/laporan/produksi-garmen/monitoring-bs",
            name: "LapMonitoringBs",
            component: () =>
                import("@/views/laporan/produksi-garmen/MonitoringBsView.vue"),
            meta: {
                title: "Laporan Monitoring BS",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "563",
            },
        },
        {
            path: "/laporan/produksi-garmen/stok-by-line",
            name: "LapStokProduksiByLine",
            component: () =>
                import("@/views/laporan/produksi-garmen/StokProduksibyLineView.vue"),
            meta: {
                title: "Stok Produksi by Line",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "564",
            },
        },
        {
            path: "/laporan/produksi-garmen/pemakaian-obat",
            name: "LapPemakaianObat",
            component: () =>
                import("@/views/laporan/produksi-garmen/PemakaianObatView.vue"),
            meta: {
                title: "Laporan Pemakaian Obat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "565",
            },
        },

        {
            path: "/laporan/ppic/keberhasilan-komitmen-kirim",
            name: "LapKeberhasilanKomitmenKirim",
            component: () =>
                import("@/views/laporan/ppic/KeberhasilanKomitmenKirimView.vue"),
            meta: {
                title: "Keberhasilan Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1326",
            },
        },
        {
            path: "/laporan/ppic/keberhasilan-komitmen-kirim/print",
            name: "LapKeberhasilanKomitmenKirimPrint",
            component: () =>
                import("@/views/laporan/ppic/KeberhasilanKomitmenKirimPrintView.vue"),
            meta: {
                title: "Cetak Keberhasilan Komitmen Kirim",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "1326",
            },
        },

        {
            path: "/laporan/produksi-spanduk/output-by-spk",
            name: "LaporanSpandukOutputBySpk",
            component: () =>
                import("@/views/laporan/spanduk/OutputBySpkView.vue"),
            meta: {
                title: "Laporan Output by SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/kekurangan-produksi",
            name: "LaporanSpandukKekuranganProduksi",
            component: () =>
                import("@/views/laporan/spanduk/KekuranganProduksiView.vue"),
            meta: {
                title: "Laporan Kekurangan Produksi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-proof",
            name: "LaporanSpandukMonitoringProof",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringProofView.vue"),
            meta: {
                title: "Laporan Monitoring Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-proof/form",
            name: "LaporanSpandukMonitoringProofCreate",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringProofFormView.vue"),
            meta: {
                title: "Monitoring Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
                browseRoute: "LaporanSpandukMonitoringProof",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-proof/form/:nomor",
            name: "LaporanSpandukMonitoringProofEdit",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringProofFormView.vue"),
            meta: {
                title: "Ubah Monitoring Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
                browseRoute: "LaporanSpandukMonitoringProof",
            },
        },
        {
            path: "/laporan/produksi-spanduk/resume-proof",
            name: "LaporanSpandukResumeProof",
            component: () =>
                import("@/views/laporan/spanduk/ResumeProofView.vue"),
            meta: {
                title: "Resume Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-pemakaian-obat",
            name: "LaporanSpandukMonitoringPemakaianObat",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringPemakaianObatView.vue"),
            meta: {
                title: "Monitoring Pemakaian Obat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-cetak",
            name: "LaporanSpandukMonitoringCetak",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringCetakView.vue"),
            meta: {
                title: "Monitoring Cetak",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-jahit",
            name: "LaporanSpandukMonitoringJahit",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringJahitView.vue"),
            meta: {
                title: "Monitoring Jahit",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-lipat",
            name: "LaporanSpandukMonitoringLipat",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringLipatView.vue"),
            meta: {
                title: "Monitoring Lipat",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-cuiring",
            name: "LaporanSpandukMonitoringCuiring",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringCuiringView.vue"),
            meta: {
                title: "Monitoring Cuiring",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-hapus-plangkan",
            name: "LaporanSpandukMonitoringHapusPlangkan",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringHapusPlangkanView.vue"),
            meta: {
                title: "Monitoring Hapus Plangkan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-afdruk",
            name: "LaporanSpandukMonitoringAfdruk",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringAfdrukView.vue"),
            meta: {
                title: "Monitoring Afdruk",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-koli",
            name: "LaporanSpandukMonitoringKoli",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringKoliView.vue"),
            meta: {
                title: "Monitoring Koli",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/bs-tusir",
            name: "LaporanSpandukBsTusir",
            component: () => import("@/views/laporan/spanduk/BsTusirView.vue"),
            meta: {
                title: "Laporan BS & Tusir",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/monitoring-hasil-proof",
            name: "LaporanSpandukMonitoringHasilProof",
            component: () =>
                import("@/views/laporan/spanduk/MonitoringHasilProofView.vue"),
            meta: {
                title: "Monitoring Hasil Proof",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/rekap-monitoring-by-spk",
            name: "LaporanSpandukRekapMonitoringBySpk",
            component: () =>
                import("@/views/laporan/spanduk/RekapMonitoringBySpkView.vue"),
            meta: {
                title: "Rekap Monitoring by SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/rekap-monitoring-by-gudang",
            name: "LaporanSpandukRekapMonitoringByGudang",
            component: () =>
                import("@/views/laporan/spanduk/RekapMonitoringByGudangView.vue"),
            meta: {
                title: "Rekap Monitoring by Gudang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/pemakaian-bahan",
            name: "LaporanSpandukPemakaianBahan",
            component: () =>
                import("@/views/laporan/spanduk/PemakaianBahanView.vue"),
            meta: {
                title: "Rekap Pemakaian Kain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/ketercapaian-komitmen-kirim",
            name: "LaporanSpandukKetercapaianKomitmenKirim",
            component: () =>
                import("@/views/laporan/spanduk/KetercapaianKomitmenKirimView.vue"),
            meta: {
                title: "Laporan Ketercapaian Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/laporan-persediaan",
            name: "LaporanSpandukLaporanPersediaan",
            component: () =>
                import("@/views/laporan/spanduk/LaporanPersediaanView.vue"),
            meta: {
                title: "Laporan Persediaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/kartu-stok-kain",
            name: "LaporanSpandukKartuStokKain",
            component: () =>
                import("@/views/laporan/spanduk/KartuStokKainView.vue"),
            meta: {
                title: "Kartu Stok Kain",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/kartu-stok-bahan-penolong",
            name: "LaporanSpandukKartuStokBahanPenolong",
            component: () =>
                import("@/views/laporan/spanduk/KartuStokBahanPenolongView.vue"),
            meta: {
                title: "Kartu Stok Bahan Penolong",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },
        {
            path: "/laporan/produksi-spanduk/laporan-lpk-bulanan",
            name: "LaporanSpandukLpkBulanan",
            component: () =>
                import("@/views/laporan/spanduk/LaporanLpkBulananView.vue"),
            meta: {
                title: "Laporan LPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "963",
            },
        },

        // ── Laporan Produksi MMT ──
        {
            path: "/laporan/produksi-mmt/monitoring-cetak",
            name: "LaporanMonitoringCetakMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringCetakMmtView.vue"),
            meta: {
                title: "Monitoring Cetak MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5551",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-cetak/print",
            name: "LaporanMonitoringCetakMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringCetakMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Cetak MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5551",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-tekstil",
            name: "LaporanMonitoringTekstilMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringTekstilMmtView.vue"),
            meta: {
                title: "Monitoring Tekstil MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5552",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-tekstil/print",
            name: "LaporanMonitoringTekstilMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringTekstilMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Tekstil MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5552",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-paperprint",
            name: "LaporanMonitoringPaperprintMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringPaperprintMmtView.vue"),
            meta: {
                title: "Monitoring Paperprint MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5553",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-paperprint/print",
            name: "LaporanMonitoringPaperprintMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringPaperprintMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Paperprint MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5553",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-sublim",
            name: "LaporanMonitoringSublimMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringSublimMmtView.vue"),
            meta: {
                title: "Monitoring Sublim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5554",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-sublim/print",
            name: "LaporanMonitoringSublimMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringSublimMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Sublim",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5554",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-proof",
            name: "LaporanMonitoringProofMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringProofMmtView.vue"),
            meta: {
                title: "Monitoring Proof MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5555",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-proof/print",
            name: "LaporanMonitoringProofMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringProofMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Proof MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5555",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-finishing",
            name: "LaporanMonitoringFinishingMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringFinishingMmtView.vue"),
            meta: {
                title: "Monitoring Finishing MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5556",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-finishing/print",
            name: "LaporanMonitoringFinishingMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringFinishingMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Finishing MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5556",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-bs",
            name: "LaporanMonitoringBsMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringBsMmtView.vue"),
            meta: {
                title: "BS & Afal Produksi MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5557",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-bs/print",
            name: "LaporanMonitoringBsMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringBsMmtPrintView.vue"),
            meta: {
                title: "Cetak BS & Afal Produksi MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5557",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-jadwal-kirim",
            name: "LaporanMonitoringJadwalKirimMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringJadwalKirimMmtView.vue"),
            meta: {
                title: "Monitoring Kiriman MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5558",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-jadwal-kirim/print",
            name: "LaporanMonitoringJadwalKirimMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringJadwalKirimMmtPrintView.vue"),
            meta: {
                title: "Cetak Monitoring Kiriman MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5558",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-lmkp",
            alias: "/laporan/produksi-mmt/lmkp",
            name: "LaporanMonitoringLmkpMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringLmkpMmtView.vue"),
            meta: {
                title: "LMKP MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5559",
            },
        },
        {
            path: "/laporan/produksi-mmt/monitoring-lmkp/print",
            alias: "/laporan/produksi-mmt/lmkp/print",
            name: "LaporanMonitoringLmkpMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/MonitoringLmkpMmtPrintView.vue"),
            meta: {
                title: "Cetak LMKP MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5559",
            },
        },
        {
            path: "/laporan/produksi-mmt/ls-bahan-utama",
            alias: "/laporan/mmt/ls-bahan-utama",
            name: "LaporanLsBahanUtamaMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/LsBahanUtamaMmtView.vue"),
            meta: {
                title: "LS Bahan Utama",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5560",
            },
        },
        {
            path: "/laporan/produksi-mmt/ls-bahan-utama/print",
            alias: "/laporan/mmt/ls-bahan-utama/print",
            name: "LaporanLsBahanUtamaMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/LsBahanUtamaMmtPrintView.vue"),
            meta: {
                title: "Cetak LS Bahan Utama",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5560",
            },
        },
        {
            path: "/laporan/produksi-mmt/ls-bahan-penolong",
            alias: "/laporan/mmt/ls-bahan-penolong",
            name: "LaporanLsBahanPenolongMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/LsBahanPenolongMmtView.vue"),
            meta: {
                title: "LS Bahan Penolong",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5561",
            },
        },
        {
            path: "/laporan/produksi-mmt/ls-bahan-penolong/print",
            alias: "/laporan/mmt/ls-bahan-penolong/print",
            name: "LaporanLsBahanPenolongMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/LsBahanPenolongMmtPrintView.vue"),
            meta: {
                title: "Cetak LS Bahan Penolong",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5561",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-pemakaian-bahan",
            alias: "/laporan/mmt/lap-pemakaian-bahan",
            name: "LapPemakaianBahanMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/LapPemakaianBahanMmtView.vue"),
            meta: {
                title: "Lap. Pemakaian Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5562",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-pemakaian-bahan/print",
            alias: "/laporan/mmt/lap-pemakaian-bahan/print",
            name: "LapPemakaianBahanMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/LapPemakaianBahanMmtPrintView.vue"),
            meta: {
                title: "Cetak Lap. Pemakaian Bahan",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5562",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-spk-mmt",
            alias: "/laporan/mmt/lap-spk-mmt",
            name: "LaporanSpkMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/LaporanSpkMmtView.vue"),
            meta: {
                title: "Laporan SPK MMT",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5563",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-spk-mmt/print",
            alias: "/laporan/mmt/lap-spk-mmt/print",
            name: "LaporanSpkMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/LaporanSpkMmtPrintView.vue"),
            meta: {
                title: "Cetak Laporan SPK MMT",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5563",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-lhk",
            alias: "/laporan/mmt/lap-lhk",
            name: "LaporanLhkMmt",
            component: () =>
                import("@/views/laporan/produksi-mmt/LaporanLhkMmtView.vue"),
            meta: {
                title: "Laporan LHK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "5564",
            },
        },
        {
            path: "/laporan/produksi-mmt/lap-lhk/print",
            alias: "/laporan/mmt/lap-lhk/print",
            name: "LaporanLhkMmtPrint",
            component: () =>
                import("@/views/laporan/produksi-mmt/LaporanLhkMmtPrintView.vue"),
            meta: {
                title: "Cetak Laporan LHK",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "5564",
            },
        },

        {
            path: "/laporan/marketing/laporan-desain",
            name: "LapDesainMarketing",
            component: () =>
                import("@/views/laporan/marketing/LaporanDesainMarketingView.vue"),
            meta: {
                title: "Laporan Desain Marketing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "316",
            },
        },
        {
            path: "/laporan/marketing/so-belum-komitmen",
            name: "LapSoBelumKomitmen",
            component: () =>
                import("@/views/laporan/marketing/SoBelumKomitmenView.vue"),
            meta: {
                title: "SO Belum Komitmen Kirim",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "571",
            },
        },
        {
            path: "/laporan/marketing/penawaran-vs-map",
            name: "LapPenawaranVsMap",
            component: () =>
                import("@/views/laporan/marketing/PenawaranVsMapView.vue"),
            meta: {
                title: "Penawaran vs MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/target-spk",
            name: "LapTargetSpk",
            component: () =>
                import("@/views/laporan/marketing/TargetSpkView.vue"),
            meta: {
                title: "Laporan Target SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "312",
            },
        },
        {
            path: "/laporan/marketing/target-vs-realisasi",
            name: "LapTargetVsRealisasi",
            component: () =>
                import("@/views/laporan/marketing/TargetVsRealisasiView.vue"),
            meta: {
                title: "Target vs Realisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/proyeksi-vs-realisasi",
            name: "LapProyeksiVsRealisasi",
            component: () =>
                import("@/views/laporan/marketing/ProyeksiVsRealisasiView.vue"),
            meta: {
                title: "Laporan Proyeksi vs Realisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1244",
            },
        },
        {
            path: "/laporan/marketing/map-belum-realisasi",
            name: "LapMapBelumRealisasi",
            component: () =>
                import("@/views/laporan/marketing/MapBelumRealisasiView.vue"),
            meta: {
                title: "MAP Belum Terealisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/spk-belum-closing",
            name: "LapSpkBelumClosing",
            component: () =>
                import("@/views/laporan/marketing/SpkBelumClosingView.vue"),
            meta: {
                title: "SO Belum Closing",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/realisasi-penjualan",
            name: "LapRealisasiPenjualan",
            component: () =>
                import("@/views/laporan/marketing/RealisasiPenjualanView.vue"),
            meta: {
                title: "Realisasi Penjualan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/rekap-map",
            name: "LapRekapMap",
            component: () =>
                import("@/views/laporan/marketing/RekapMapView.vue"),
            meta: {
                title: "Rekap MAP",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "311",
            },
        },
        {
            path: "/laporan/marketing/rekap-penawaran",
            name: "LapRekapPenawaran",
            component: () =>
                import("@/views/laporan/marketing/RekapPenawaranView.vue"),
            meta: {
                title: "Rekap Penawaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "310",
            },
        },
        {
            path: "/laporan/marketing/revisi-map",
            name: "LapRevisiMemoSpk",
            component: () =>
                import("@/views/laporan/marketing/RevisiMemoSpkView.vue"),
            meta: {
                title: "Laporan Revisi Memo SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "966",
            },
        },
        {
            path: "/laporan/marketing/realisasi-kirim-spk",
            name: "LapRealisasiKirimSpk",
            component: () =>
                import("@/views/laporan/marketing/RealisasiPengirimanSpkView.vue"),
            meta: {
                title: "Realisasi Pengiriman SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "302",
            },
        },
        {
            path: "/laporan/marketing/realisasi-kirim-memo",
            name: "LapRealisasiKirimMemo",
            component: () =>
                import("@/views/laporan/marketing/RealisasiPengirimanMemoView.vue"),
            meta: {
                title: "Realisasi Pengiriman Memo",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "303",
            },
        },
        {
            path: "/laporan/marketing/proyeksi-bulanan",
            name: "LapProyeksiBulanan",
            component: () =>
                import("@/views/laporan/marketing/ProyeksiBulananView.vue"),
            meta: {
                title: "Laporan Proyeksi Bulanan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1294",
            },
        },
        {
            path: "/laporan/marketing/target-vs-achievement",
            name: "LapTargetVsAchievement",
            component: () =>
                import("@/views/laporan/marketing/TargetVsAchievementView.vue"),
            meta: {
                title: "Monitoring Target vs Achievement",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "314",
            },
        },
        {
            path: "/laporan/marketing/kunjungan-sales",
            name: "LapKunjunganSales",
            component: () =>
                import("@/views/laporan/marketing/KunjunganSalesView.vue"),
            meta: {
                title: "Laporan Kunjungan Sales",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "313",
            },
        },

        {
            path: "/laporan/penjualan/penawaran-vs-spk",
            name: "LapPenawaranVsSpk",
            component: () =>
                import("@/views/laporan/penjualan/PenawaranVsSpkView.vue"),
            meta: {
                title: "Penawaran vs SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "301",
            },
        },
        {
            path: "/laporan/penjualan/realisasi-penawaran",
            name: "LapRealisasiPenawaran",
            component: () =>
                import("@/views/laporan/penjualan/RealisasiPenawaranView.vue"),
            meta: {
                title: "Laporan Realisasi Penawaran",
                layout: "DefaultLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/laporan/penjualan/spk-vs-stbj",
            name: "LaporanSpkVsStbj",
            component: () =>
                import("@/views/laporan/penjualan/SpkVsStbjView.vue"),
            meta: {
                title: "Laporan SPK vs STBJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "304",
            },
        },
        {
            path: "/laporan/penjualan/spk-vs-sj",
            name: "LaporanSpkVsSj",
            component: () =>
                import("@/views/laporan/penjualan/SpkVsSjView.vue"),
            meta: {
                title: "Laporan SPK vs SJ",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "305",
            },
        },
        {
            path: "/laporan/penjualan/spk-vs-sj-vs-inv",
            name: "LaporanSpkVsSjVsInv",
            component: () =>
                import("@/views/laporan/penjualan/SpkVsSjVsInvView.vue"),
            meta: {
                title: "Laporan SO vs SJ vs Invoice",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "306",
            },
        },
        {
            path: "/laporan/penjualan/map-vs-sj",
            name: "LapMapVsSj",
            component: () =>
                import("@/views/laporan/penjualan/MapVsSjView.vue"),
            meta: {
                title: "Laporan MAP vs Surat Jalan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "307",
            },
        },
        {
            path: "/laporan/penjualan/map-vs-spk",
            name: "LapMapVsSpk",
            component: () =>
                import("@/views/laporan/penjualan/MapVsSpkView.vue"),
            meta: {
                title: "Laporan MAP vs SPK",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "308",
            },
        },

        {
            path: "/laporan/piutang/detail-piutang",
            name: "LapDetailPiutang",
            component: () =>
                import("@/views/laporan/piutang/DetailPiutangView.vue"),
            meta: {
                title: "Laporan Detail Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968", // Pakai ID parent sebagai penjaga halaman
            },
        },
        {
            path: "/laporan/piutang/rekap-piutang",
            name: "LapRekapPiutang",
            component: () =>
                import("@/views/laporan/piutang/RekapPiutangView.vue"),
            meta: {
                title: "Laporan Rekap Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968",
            },
        },
        {
            path: "/laporan/piutang/kartu-piutang",
            name: "LapKartuPiutang",
            component: () =>
                import("@/views/laporan/piutang/KartuPiutangView.vue"),
            meta: {
                title: "Laporan Kartu Piutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968", // Parent Menu ID Laporan Piutang
            },
        },
        {
            path: "/laporan/piutang/spk-terkirim-belum-invoice",
            name: "LapSpkTerkirimBelumInvoice",
            component: () =>
                import("@/views/laporan/piutang/SpkTerkirimBelumInvoiceView.vue"),
            meta: {
                title: "SPK Terkirim Belum Invoice",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968", // Mengikuti hak akses parent Laporan Piutang
            },
        },
        {
            path: "/laporan/piutang/daftar-penerimaan",
            name: "LapDaftarPenerimaan",
            component: () =>
                import("@/views/laporan/piutang/DaftarPenerimaanView.vue"),
            meta: {
                title: "Laporan Daftar Penerimaan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968", // Mengikuti hak akses parent menu piutang
            },
        },
        {
            path: "/laporan/piutang/cek-gagal-link",
            name: "LapCekGagalLink",
            component: () =>
                import("@/views/laporan/piutang/CekGagalLinkView.vue"),
            meta: {
                title: "Cek Gagal Link Pembayaran",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "968", // Mengikuti parent Laporan Piutang
            },
        },
        {
            path: "/laporan/finance/list-jurnal",
            name: "LaporanFinanceListJurnal",
            component: () =>
                import("@/views/laporan/finance/ListJurnalView.vue"),
            meta: {
                title: "List Jurnal",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/buku-besar",
            name: "LaporanFinanceBukuBesar",
            component: () =>
                import("@/views/laporan/finance/BukuBesarView.vue"),
            meta: {
                title: "Buku Besar",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/kasbon-belum-selesai",
            name: "LaporanFinanceKasbonBelumSelesai",
            component: () =>
                import("@/views/laporan/finance/KasbonBelumSelesaiView.vue"),
            meta: {
                title: "Kasbon Belum Selesai",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/rekonsiliasi-bank",
            name: "LaporanFinanceRekonsiliasiBank",
            component: () =>
                import("@/views/laporan/finance/RekonsiliasiBankLaporanView.vue"),
            meta: {
                title: "Rekonsiliasi Bank",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/stok-finance",
            name: "LaporanFinanceStokFinance",
            component: () =>
                import("@/views/laporan/finance/StokFinanceView.vue"),
            meta: {
                title: "Stok Finance",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/daftar-hutang",
            name: "LaporanFinanceDaftarHutang",
            component: () =>
                import("@/views/laporan/finance/DaftarHutangView.vue"),
            meta: {
                title: "Daftar Hutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/biaya-per-divisi",
            name: "LaporanFinanceBiayaPerDivisi",
            component: () =>
                import("@/views/laporan/finance/BiayaPerDivisiView.vue"),
            meta: {
                title: "Biaya per Divisi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/finance/biaya-per-divisi/print",
            name: "LaporanFinanceBiayaPerDivisiPrint",
            component: () =>
                import("@/views/laporan/finance/BiayaPerDivisiPrintView.vue"),
            meta: {
                title: "Cetak Biaya per Divisi",
                layout: "BlankLayout",
                requiresAuth: true,
                menuId: "969",
            },
        },
        {
            path: "/laporan/pembelian/po-outstanding",
            name: "LaporanPembelianPoOutstanding",
            component: () =>
                import("@/views/laporan/pembelian/PoOutstandingView.vue"),
            meta: {
                title: "PO Outstanding",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "975",
            },
        },
        {
            path: "/laporan/pembelian/rekap-belum-realisasi",
            name: "LaporanPembelianRekapBelumRealisasi",
            component: () =>
                import("@/views/laporan/pembelian/RekapBelumRealisasiView.vue"),
            meta: {
                title: "Rekap Pembayaran Belum Realisasi",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "975",
            },
        },
        {
            path: "/laporan/pembelian/kartu-hutang",
            name: "LaporanPembelianKartuHutang",
            component: () =>
                import("@/views/laporan/pembelian/KartuHutangView.vue"),
            meta: {
                title: "Kartu Hutang per Supplier",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "975",
            },
        },
        {
            path: "/laporan/pembelian/rekap-hutang",
            name: "LaporanPembelianRekapHutang",
            component: () =>
                import("@/views/laporan/pembelian/RekapHutangView.vue"),
            meta: {
                title: "Rekap Hutang",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "975",
            },
        },
        {
            path: "/laporan/pembelian/penyelesaian-dana-belanja",
            name: "LaporanPembelianPenyelesaianDanaBelanja",
            component: () =>
                import("@/views/laporan/pembelian/PenyelesaianDanaBelanjaView.vue"),
            meta: {
                title: "Penyelesaian Dana Belanja",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "975",
            },
        },

        // ── Tools ───────────────────────────────────────────────────
        {
            path: "/tools/users",
            name: "MasterUser",
            component: () => import("@/views/tools/UserView.vue"),
            meta: {
                title: "Master User",
                layout: "DefaultLayout",
                requiresAuth: true,
                // Tidak perlu menuId karena backend menggunakan requireAdmin
            },
        },
        {
            path: "/tools/master-role",
            name: "MasterRole",
            component: () => import("@/views/tools/MasterRoleView.vue"),
            meta: {
                title: "Master Role",
                layout: "DefaultLayout",
                requiresAuth: true,
                // Tidak perlu menuId karena backend menggunakan requireAdmin
            },
        },
        {
            path: "/tools/users/create",
            name: "UserFormCreate",
            component: () => import("@/views/tools/UserFormView.vue"),
            meta: {
                title: "Buat User",
                layout: "DefaultLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/tools/users/edit/:kode",
            name: "UserFormEdit",
            component: () => import("@/views/tools/UserFormView.vue"),
            meta: {
                title: "Ubah User",
                layout: "DefaultLayout",
                requiresAuth: true,
            },
        },
        {
            path: "/tools/approval",
            name: "ToolsApproval",
            component: () =>
                import("@/views/tools/approval/ToolsApprovalView.vue"),
            meta: {
                title: "Tools Approval",
                layout: "DefaultLayout",
                requiresAuth: true,
                // Tidak perlu menuId tunggal di meta sini, karena divalidasi di dalam halamannya
            },
        },
        {
            path: "/tools/relationship-map",
            name: "ToolsRelationshipMap",
            component: () => import("@/views/tools/RelationshipMapView.vue"),
            meta: {
                title: "Relationship Map",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1321",
            },
        },
        {
            path: "/tools/sistem-informasi-bahan",
            name: "SistemInformasiBahan",
            component: () =>
                import("@/views/tools/SistemInformasiBahanView.vue"),
            meta: {
                title: "Sistem Informasi Bahan",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1322",
            },
        },
        {
            path: "/tools/kelola-pic-agenda",
            name: "KelolaPicAgenda",
            component: () => import("@/views/tools/KelolaPicAgendaView.vue"),
            meta: {
                title: "Kelola PIC Agenda",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1324",
            },
        },
        {
            path: "/tools/notulensi-meeting",
            name: "NotulensiMeeting",
            component: () => import("@/views/tools/NotulensiMeetingView.vue"),
            meta: {
                title: "Notulensi Meeting",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1328",
            },
        },
        {
            path: "/tools/notulensi-meeting/create",
            name: "NotulensiMeetingCreate",
            component: () =>
                import("@/views/tools/NotulensiMeetingFormView.vue"),
            meta: {
                title: "Buat Notulensi Meeting",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1328",
                browseRoute: "NotulensiMeeting",
            },
        },
        {
            path: "/tools/notulensi-meeting/edit/:nomor",
            name: "NotulensiMeetingEdit",
            component: () =>
                import("@/views/tools/NotulensiMeetingFormView.vue"),
            meta: {
                title: "Ubah Notulensi Meeting",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1328",
                browseRoute: "NotulensiMeeting",
            },
        },
        {
            path: "/tools/notulensi-meeting/print/:nomor",
            name: "NotulensiMeetingPrint",
            component: () =>
                import("@/views/tools/NotulensiMeetingPrintView.vue"),
            meta: { requiresAuth: true, layout: "BlankLayout" },
        },
        {
            path: "/tools/pengajuan-sistem",
            name: "PengajuanSistem",
            component: () => import("@/views/tools/PengajuanSistemView.vue"),
            meta: {
                title: "Pengajuan Update & Komplain Sistem",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1333",
            },
        },
        {
            path: "/tools/pengajuan-sistem/create",
            name: "PengajuanSistemCreate",
            component: () =>
                import("@/views/tools/PengajuanSistemFormView.vue"),
            meta: {
                title: "Buat Pengajuan Sistem",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1333",
                browseRoute: "PengajuanSistem",
            },
        },
        {
            path: "/tools/pengajuan-sistem/edit/:nomor",
            name: "PengajuanSistemEdit",
            component: () =>
                import("@/views/tools/PengajuanSistemFormView.vue"),
            meta: {
                title: "Detail / Edit Pengajuan Sistem",
                layout: "DefaultLayout",
                requiresAuth: true,
                menuId: "1333",
                browseRoute: "PengajuanSistem",
            },
        },

        // ── Error Pages ───────────────────────────────────────────────────
        {
            path: "/403",
            name: "Unauthorized",
            component: () => import("@/views/errors/UnauthorizedView.vue"),
            meta: {
                layout: "AuthLayout",
                requiresAuth: false,
                title: "Akses Ditolak",
            },
        },
        {
            // Catch-all — HARUS paling bawah
            path: "/:pathMatch(.*)*",
            name: "NotFound",
            component: () => import("@/views/errors/NotFoundView.vue"),
            meta: {
                layout: "AuthLayout",
                requiresAuth: false,
                title: "Halaman Tidak Ditemukan",
            },
        },
    ],
});

// ── Navigation Guard ──────────────────────────────────────────────────
router.beforeEach((to, _from) => {
    const authStore = useAuthStore();

    // 1. Belum login → ke Login
    if (to.meta.requiresAuth && !authStore.isAuthenticated) {
        return { name: "Login", query: { redirect: to.fullPath } };
    }

    // 2. Sudah login tapi buka halaman Login → ke rute redirect atau Dashboard
    if (to.name === "Login" && authStore.isAuthenticated) {
        const target = (to.query.redirect as string) || "/";
        if (
            target.startsWith("/") &&
            !target.startsWith("//") &&
            target !== "/login"
        ) {
            return target;
        }
        return { name: "Dashboard" };
    }

    // 3. Punya menuId tapi tidak ada hak akses → ke 403
    // Perhatikan: Karena menu Master User tidak punya to.meta.menuId, blok ini akan dilewati.
    // Ini aman karena Master User tidak mewajibkan menuId, melainkan cukup proteksi Admin dari backend/URL
    if (to.meta.menuId && !(to.meta.bebasPreview && to.query.preview === "1")) {
        const ids = [
            String(to.meta.menuId),
            ...((to.meta.altMenuIds as string[]) || []).map(String),
        ];
        if (!ids.some((id) => authStore.can(id, "view"))) {
            return { name: "Unauthorized", query: { from: to.fullPath } };
        }
    }

    // Jika semua kondisi aman, router otomatis melanjutkan perjalanan tanpa return apa pun
    // (Sama dengan memanggil next() tanpa parameter di versi Vue Router lama)
});

// ── Sinkronisasi Tabs ────────────────────────────────────────────────
// Setiap navigasi sukses ke halaman DefaultLayout otomatis dibuka
// sebagai tab. Ini menangani SEMUA jalur navigasi: klik menu di Navbar,
// klik link di dalam halaman, router.push() programatik, browser
// back/forward — bukan cuma klik di TabBar.
router.afterEach((to) => {
    // Judul di-set setelah navigasi sukses, supaya navigasi yang dibatalkan
    // atau ditimpa tidak meninggalkan judul basi.
    const pageTitle = to.meta?.title || to.name || "App";
    document.title = `${String(pageTitle)} - MANKSI`;

    // Halaman print/blank/login/error gak perlu jadi tab
    if (to.meta.layout !== "DefaultLayout") return;
    if (!to.meta.requiresAuth) return;

    const tabsStore = useTabsStore();

    if (!tabsStore.isReady) {
        tabsStore.initDefaultTabs();
        if (to.path === "/") return;
    }

    tabsStore.openTab({
        title: (to.meta.title as string) || to.name?.toString() || "Halaman",
        path: to.path,
        query: Object.keys(to.query).length > 0 ? to.query : undefined,
        icon: getMenuIcon(to.path),
        closable: to.path !== "/",
    });
});

export default router;
