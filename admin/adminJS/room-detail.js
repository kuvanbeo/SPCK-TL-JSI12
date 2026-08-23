import { db, requireAdmin, initAdminUI, escapeHTML, money, dateText, toast, confirmAction } from "./admin-common.js";
import { doc, getDoc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

await requireAdmin();
initAdminUI("rooms");

const box=document.getElementById("room-detail-admin");
const actions=document.getElementById("detail-actions");
const params=new URLSearchParams(location.search);
const roomId=params.get("id");
const from=params.get("from")==="pending"?"pending.html":"rooms.html";
document.getElementById("btn-back").addEventListener("click",()=>location.href=from);

let room=null;
function approval(){ return room?.approvalStatus||"approved"; }
function rentalStatus(){ return room?.status==="rented"?"rented":"available"; }
function approvalLabel(){ return approval()==="pending"?"Chờ duyệt":approval()==="rejected"?"Đã từ chối":"Đã duyệt"; }
function rentalLabel(){ return rentalStatus()==="rented"?"Đã cho thuê":"Đang cho thuê"; }
function safeImage(value){ const v=String(value||"").trim(); return /^https?:\/\//i.test(v)?v:""; }
function getType(value){ return ({"phong-tro":"Phòng trọ","studio":"Căn hộ Studio","can-ho":"Căn hộ dịch vụ","o-ghep":"Phòng ở ghép"})[value]||value||"—"; }
function listAmenities(value){ return Array.isArray(value)&&value.length?value.join(", "):"Chưa cập nhật"; }

function render(){
  const image=safeImage(room.imageUrl||room.images?.[0]);
  box.innerHTML=`
    <div class="admin-room-detail">
      <div class="admin-room-hero">${image?`<img src="${escapeHTML(image)}" alt="${escapeHTML(room.title||"Phòng")}">`:'<div class="detail-image-empty">Chưa có ảnh</div>'}</div>
      <div class="admin-room-info">
        <div class="detail-badges"><span class="badge ${approval()==="pending"?"badge-yellow":approval()==="rejected"?"badge-red":"badge-blue"}">${approvalLabel()}</span><span class="badge ${rentalStatus()==="rented"?"badge-gray":"badge-green"}">${rentalLabel()}</span></div>
        <h2>${escapeHTML(room.title||"Phòng chưa có tên")}</h2>
        <p class="detail-address">${escapeHTML(room.address||"Chưa cập nhật địa chỉ")}</p>
        <div class="detail-price">${money(room.price)} <span>/ tháng</span></div>
        <div class="detail-grid">
          <div class="detail-field"><label>Document ID</label><strong>${escapeHTML(room.id)}</strong></div>
          <div class="detail-field"><label>Loại phòng</label><strong>${escapeHTML(getType(room.type))}</strong></div>
          <div class="detail-field"><label>Quận / khu vực</label><strong>${escapeHTML(room.district||"—")}</strong></div>
          <div class="detail-field"><label>Diện tích</label><strong>${escapeHTML(room.area||0)} m²</strong></div>
          <div class="detail-field"><label>Số người tối đa</label><strong>${escapeHTML(room.maximumPeople||"—")}</strong></div>
          <div class="detail-field"><label>Ngày đăng</label><strong>${dateText(room.createdAt||room.created)}</strong></div>
          <div class="detail-field"><label>Người đăng</label><strong>${escapeHTML(room.ownerName||room.fullname||"—")}</strong></div>
          <div class="detail-field"><label>Email</label><strong>${escapeHTML(room.ownerEmail||room.email||"—")}</strong></div>
          <div class="detail-field"><label>Số điện thoại</label><strong>${escapeHTML(room.phone||room.contact||"—")}</strong></div>
          <div class="detail-field"><label>Owner UID</label><strong>${escapeHTML(room.ownerId||"—")}</strong></div>
          <div class="detail-field full"><label>Tiện nghi</label><div>${escapeHTML(listAmenities(room.amenities))}</div></div>
          <div class="detail-field full"><label>Mô tả</label><div class="detail-description">${escapeHTML(room.description||"Chưa có mô tả")}</div></div>
        </div>
      </div>
    </div>`;

  actions.innerHTML=`
    <button class="btn btn-primary" data-act="edit">Sửa thông tin</button>
    ${approval()!=="approved"?'<button class="btn btn-success" data-act="approve">Duyệt phòng</button>':''}
    ${approval()!=="rejected"?'<button class="btn btn-warning" data-act="reject">Từ chối</button>':''}
    <button class="btn btn-danger" data-act="delete">Xóa phòng</button>`;
}

async function load(){
  if(!roomId){ box.innerHTML='<div class="empty">Thiếu ID phòng.</div>'; actions.innerHTML=''; return; }
  try{
    const snap=await getDoc(doc(db,"rooms",roomId));
    if(!snap.exists()){ box.innerHTML='<div class="empty">Phòng không tồn tại hoặc đã bị xóa.</div>'; actions.innerHTML=''; return; }
    room={id:snap.id,...snap.data()};
    render();
  }catch(error){
    console.error(error);
    box.innerHTML=`<div class="empty">Không tải được phòng: ${escapeHTML(error.code||error.message||"lỗi Firebase")}</div>`;
  }
}

actions.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-act]");
  if(!button||!room) return;
  try{
    if(button.dataset.act==="edit"){ location.href=`rooms.html?edit=${encodeURIComponent(room.id)}`; return; }
    if(button.dataset.act==="approve"){
      await updateDoc(doc(db,"rooms",room.id),{approvalStatus:"approved",reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()});
      room.approvalStatus="approved";
      toast("Đã duyệt phòng. Phòng đã được phép hiển thị.","success");
    }
    if(button.dataset.act==="reject"){
      if(!confirmAction("Từ chối bài đăng này?")) return;
      await updateDoc(doc(db,"rooms",room.id),{approvalStatus:"rejected",reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()});
      room.approvalStatus="rejected";
      toast("Đã từ chối bài đăng.");
    }
    if(button.dataset.act==="delete"){
      if(!confirmAction(`Xóa vĩnh viễn phòng “${room.title||"này"}”?`)) return;
      await deleteDoc(doc(db,"rooms",room.id));
      toast("Đã xóa phòng.","success");
      setTimeout(()=>location.href="rooms.html",500);
      return;
    }
    render();
  }catch(error){
    console.error(error);
    toast(`Không thể thực hiện: ${error.code||error.message||"lỗi Firebase"}. Kiểm tra Firestore Rules.`,"error");
  }
});
load();
