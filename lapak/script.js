/**
 * Aplikasi Pencatatan Iuran Anggota
 * Menggunakan localStorage sebagai penyimpanan data
 */

// ===== Konstanta & Storage Key =====
const STORAGE_KEY = "memberDuesApp";

// ===== State Management =====
let members = []; // Daftar anggota
let editingId = null; // ID anggota yang sedang diedit
let deleteId = null; // ID yang akan dihapus (konfirmasi)

// ===== Element References =====
const $ = (id) => document.getElementById(id);

// ===== Inisialisasi =====
document.addEventListener("DOMContentLoaded", () => {
  loadData();
  setupDateDefaults();
  attachEventListeners();
  renderAll();
});

/** Setup tanggal & bulan default di form */
function setupDateDefaults() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const year = today.getFullYear();
  const day = String(today.getDate()).padStart(2, "0");

  $("bulan").value = `${year}-${month}`;
  $("tanggalBayar").value = `${year}-${month}-${day}`;

  // Tampilkan tanggal hari ini di header
  const options = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  $("currentDate").textContent = today.toLocaleDateString("id-ID", options);
}

/** Pasang event listener ke semua elemen form & filter */
function attachEventListeners() {
  $("memberForm").addEventListener("submit", handleSubmit);
  $("btnReset").addEventListener("click", resetForm);
  $("searchInput").addEventListener("input", renderTable);
  $("filterBulan").addEventListener("change", renderTable);
  $("filterStatus").addEventListener("change", renderTable);
  $("btnResetFilter").addEventListener("click", resetFilter);
  $("btnCancel").addEventListener("click", hideModal);
  $("btnConfirm").addEventListener("click", confirmDelete);
}

// ===== LocalStorage Operations =====
/** Muat data dari localStorage */
function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  members = saved ? JSON.parse(saved) : [];
}

/** Simpan data ke localStorage */
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
}

// ===== Render Function =====
/** Render ulang semua komponen */
function renderAll() {
  renderDashboard();
  renderTable();
}

/** Render statistik dashboard */
function renderDashboard() {
  const total = members.length;
  const paid = members.filter((m) => m.status === "Sudah Bayar").length;
  const unpaid = total - paid;
  const totalCollected = members
    .filter((m) => m.status === "Sudah Bayar")
    .reduce((sum, m) => sum + Number(m.nominal), 0);
  const target = members.reduce((sum, m) => sum + Number(m.nominal), 0);
  const percentage = total > 0 ? Math.round((paid / total) * 100) : 0;

  $("totalAnggota").textContent = total;
  $("sudahBayar").textContent = paid;
  $("belumBayar").textContent = unpaid;
  $("totalTerkumpul").textContent = formatRupiah(totalCollected);
  $("targetIuran").textContent = formatRupiah(target);
  $("progressPercentage").textContent = percentage + "%";
  $("progressFill").style.width = percentage + "%";
}

/** Render tabel anggota dengan filter */
function renderTable() {
  const tbody = $("memberTableBody");
  const emptyState = $("emptyState");
  const table = $("memberTable");

  // Ambil nilai filter
  const search = $("searchInput").value.toLowerCase();
  const filterBulan = $("filterBulan").value;
  const filterStatus = $("filterStatus").value;

  // Terapkan filter
  const filtered = members.filter((m) => {
    const matchSearch = m.nama.toLowerCase().includes(search);
    const matchBulan = !filterBulan || m.bulan === filterBulan;
    const matchStatus = !filterStatus || m.status === filterStatus;
    return matchSearch && matchBulan && matchStatus;
  });

  // Tampilkan empty state jika kosong
  if (filtered.length === 0) {
    table.style.display = "none";
    emptyState.style.display = "block";
    if (members.length > 0 && filtered.length === 0) {
      $("emptyState").querySelector("h3").textContent = "Tidak Ada Hasil";
      $("emptyState").querySelector("p").textContent =
        "Coba ubah filter atau kata kunci pencarian.";
    } else {
      $("emptyState").querySelector("h3").textContent = "Belum Ada Data";
      $("emptyState").querySelector("p").textContent =
        "Tambahkan anggota pertama Anda melalui form di atas.";
    }
    return;
  }

  table.style.display = "table";
  emptyState.style.display = "none";

  // Render baris tabel
  tbody.innerHTML = filtered
    .map(
      (m, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(m.nama)}</strong></td>
            <td>${formatBulan(m.bulan)}</td>
            <td>${formatRupiah(Number(m.nominal))}</td>
            <td>${m.tanggalBayar ? formatDate(m.tanggalBayar) : "-"}</td>
            <td>
                <span class="status-badge ${
                  m.status === "Sudah Bayar" ? "status-paid" : "status-unpaid"
                }">
                    ${m.status === "Sudah Bayar" ? "✅" : "⏳"} ${m.status}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-edit" onclick="editMember('${
                      m.id
                    }')">✏️ Edit</button>
                    <button class="btn btn-delete" onclick="requestDelete('${
                      m.id
                    }')">🗑️ Hapus</button>
                </div>
            </td>
        </tr>
    `
    )
    .join("");
}

// ===== Form Handlers =====
/** Handle submit form (tambah/edit) */
function handleSubmit(e) {
  e.preventDefault();

  const nominal = Number($("nominal").value);

  // Validasi nominal
  if (!nominal || nominal < 0) {
    showToast("Nominal iuran harus diisi dan tidak boleh negatif", "error");
    return;
  }

  const memberData = {
    nama: $("nama").value.trim(),
    phone: $("phone").value.trim(),
    nominal: nominal,
    bulan: $("bulan").value,
    tanggalBayar: $("tanggalBayar").value,
    status: $("status").value,
  };

  if (editingId) {
    // Update anggota yang ada
    const index = members.findIndex((m) => m.id === editingId);
    if (index !== -1) {
      members[index] = { ...members[index], ...memberData };
      showToast("Data berhasil diubah", "success");
    }
    resetForm();
  } else {
    // Tambah anggota baru
    const newMember = {
      id: generateId(),
      ...memberData,
      createdAt: new Date().toISOString(),
    };
    members.unshift(newMember);
    showToast("Data berhasil ditambahkan", "success");
    $("memberForm").reset();
    setupDateDefaults();
  }

  saveData();
  renderAll();
}

/** Reset form ke mode tambah */
function resetForm() {
  editingId = null;
  $("memberForm").reset();
  setupDateDefaults();
  $("formTitle").textContent = "➕ Tambah Anggota Baru";
  $("btnSubmit").textContent = "💾 Simpan";
  $("btnReset").style.display = "none";
  $("memberId").value = "";
}

/** Reset semua filter pencarian */
function resetFilter() {
  $("searchInput").value = "";
  $("filterBulan").value = "";
  $("filterStatus").value = "";
  renderTable();
}

// ===== CRUD Operations =====
/** Isi form dengan data anggota untuk diedit */
function editMember(id) {
  const member = members.find((m) => m.id === id);
  if (!member) return;

  editingId = id;
  $("memberId").value = id;
  $("nama").value = member.nama;
  $("phone").value = member.phone || "";
  $("nominal").value = member.nominal;
  $("bulan").value = member.bulan;
  $("tanggalBayar").value = member.tanggalBayar || "";
  $("status").value = member.status;

  $("formTitle").textContent = "✏️ Edit Data Anggota";
  $("btnSubmit").textContent = "💾 Perbarui";
  $("btnReset").style.display = "inline-flex";

  // Scroll ke form
  document
    .querySelector(".form-section")
    .scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Tampilkan modal konfirmasi sebelum hapus */
function requestDelete(id) {
  const member = members.find((m) => m.id === id);
  if (!member) return;

  deleteId = id;
  $("modalTitle").textContent = "Hapus Data?";
  $(
    "modalMessage"
  ).textContent = `Apakah Anda yakin ingin menghapus data "${member.nama}"? Tindakan ini tidak dapat dibatalkan.`;
  $("confirmModal").classList.add("show");
}

/** Konfirmasi penghapusan dari modal */
function confirmDelete() {
  if (!deleteId) return;

  members = members.filter((m) => m.id !== deleteId);
  saveData();
  renderAll();
  showToast("Data berhasil dihapus", "success");

  // Jika data yang dihapus sedang diedit, reset form
  if (editingId === deleteId) resetForm();

  deleteId = null;
  hideModal();
}

/** Sembunyikan modal konfirmasi */
function hideModal() {
  $("confirmModal").classList.remove("show");
  deleteId = null;
}

// ===== Utility Functions =====
/** Generate unique ID */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

/** Format angka ke Rupiah */
function formatRupiah(angka) {
  return "Rp " + Number(angka).toLocaleString("id-ID");
}

/** Format bulan (YYYY-MM) ke "Bulan YYYY" */
function formatBulan(ym) {
  if (!ym) return "-";
  const [year, month] = ym.split("-");
  const bulanNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  return `${bulanNames[parseInt(month) - 1]} ${year}`;
}

/** Format tanggal YYYY-MM-DD ke format Indonesia */
function formatDate(dateStr) {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Escape HTML untuk mencegah XSS */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ===== Toast Notification =====
/** Tampilkan notifikasi toast */
function showToast(message, type = "info") {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = `toast ${type} show`;

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// Expose fungsi ke global scope untuk dipanggil via onclick di HTML
window.editMember = editMember;
window.requestDelete = requestDelete;
