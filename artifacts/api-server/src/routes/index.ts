import { Router, type IRouter } from "express";
import healthRouter from "./health";
import wigsRouter from "./wigs";
import sellersRouter from "./sellers";
import assignmentsRouter from "./assignments";
import dashboardRouter from "./dashboard";
import stockRouter from "./stock";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/wigs", wigsRouter);
router.use("/sellers", sellersRouter);
router.use("/assignments", assignmentsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/stock", stockRouter);

export default router;
