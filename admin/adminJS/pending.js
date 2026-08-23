import { db, requireAdmin, initAdminUI, escapeHTML, money, dateText, toast, confirmAction } from "./admin-common.js";
import { collection, getDocs, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

await requireAdmin();
initAdminUI("pending");

let rooms=[];
const body=document.getElementById("pending-body");
const search=document.getElementById("search");
function safeImage(value){ const v=String(value||"").trim(); return /^https?:\/\//i.test(v)?v:""; }

async function load(){
  try{
    const snap=await getDocs(collection(db,"rooms"));
    rooms=snap.docs.map(d=>({id:d.id,...d.data()})).filter(room=>room.approvalStatus==="pending");
    render();
  }catch(error){
    console.error(error);
    body.innerHTML='<tr><td colspan="5" class="empty">Không tải được bài chờ duyệt. Kiểm tra Firestore Rules.</td></tr>';
  }
}

function render(){
  const q=search.value.trim().toLowerCase();
  const list=rooms.filter(room=>`${room.title||""} ${room.address||""} ${room.ownerName||""} ${room.ownerEmail||""}`.toLowerCase().includes(q));
  if(!list.length){ body.innerHTML='<tr><td colspan="5" class="empty">Không có bài nào đang chờ duyệt.</td></tr>'; return; }
  body.innerHTML=list.map(room=>{
    const img=safeImage(room.imageUrl||room.images?.[0]);
    return `<tr>
      <td><div class="room-cell">${img?`<img class="thumb" src="${escapeHTML(img)}" alt="">`:'<div class="thumb"></div>'}<div><strong>${escapeHTML(room.title||"Chưa đặt tên")}</strong><small>${escapeHTML(room.address||"")}</small></div></div></td>
      <td>${escapeHTML(room.ownerName||room.fullname||"—")}<br><small class="muted">${escapeHTML(room.ownerEmail||"")}</small></td>
      <td><strong>${money(room.price)}</strong><br><small class="muted">${Number(room.area||0)} m²</small></td>
      <td>${dateText(room.createdAt||room.created)}</td>
      <td><div class="row-actions"><button class="btn btn-sm btn-primary" data-act="view" data-id="${room.id}">Xem chi tiết</button><button class="btn btn-sm btn-success" data-act="approve" data-id="${room.id}">Duyệt</button><button class="btn btn-sm btn-danger" data-act="reject" data-id="${room.id}">Từ chối</button></div></td>
    </tr>`;
  }).join("");
}

async function setApproval(room,status){
  await updateDoc(doc(db,"rooms",room.id),{approvalStatus:status,reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()});
  rooms=rooms.filter(item=>item.id!==room.id);
  toast(status==="approved"?"Đã duyệt. Phòng sẽ xuất hiện trên trang tìm trọ.":"Đã từ chối bài đăng.",status==="approved"?"success":"");
  render();
}

search.addEventListener("input",render);
body.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-act]");
  if(!button) return;
  const room=rooms.find(item=>item.id===button.dataset.id);
  if(!room) return;
  if(button.dataset.act==="view"){
    location.href=`room-detail.html?id=${encodeURIComponent(room.id)}&from=pending`;
    return;
  }
  try{
    if(button.dataset.act==="approve") await setApproval(room,"approved");
    if(button.dataset.act==="reject" && confirmAction(`Từ chối bài “${room.title||"này"}”?`)) await setApproval(room,"rejected");
  }catch(error){
    console.error(error);
    toast(`Thao tác thất bại: ${error.code||error.message||"lỗi Firebase"}. Kiểm tra Firestore Rules.`,"error");
  }
});
load();
