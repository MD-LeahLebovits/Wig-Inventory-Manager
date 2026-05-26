import { Router, type IRouter } from "express";
import healthRouter from "./health";
import wigsRouter from "./wigs";
import sellersRouter from "./sellers";
import assignmentsRouter from "./assignments";
import dashboardRouter from "./dashboard";
import stockRouter from "./stock";
import trackingRouter from "./tracking";
import uberRouter from "./uber";
import chatRouter from "./chat";
import wigRequestsRouter from "./wig-requests";
import recallRequestsRouter from "./recall-requests";
import shipmentsRouter from "./shipments";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/wigs", wigsRouter);
router.use("/sellers", sellersRouter);
router.use("/assignments", assignmentsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/stock", stockRouter);
router.use("/tracking", trackingRouter);
router.use("/uber", uberRouter);
router.use("/chat", chatRouter);
router.use("/wig-requests", wigRequestsRouter);
router.use("/recall-requests", recallRequestsRouter);
router.use("/shipments", shipmentsRouter);

export default router;
