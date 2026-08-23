import { requireAdmin, initAdminUI } from "./admin-common.js";

await requireAdmin();
initAdminUI("dashboard");
