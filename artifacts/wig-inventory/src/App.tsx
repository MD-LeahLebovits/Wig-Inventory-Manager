import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OrderProvider } from "@/context/OrderContext";

import Dashboard from "@/pages/Dashboard";
import Inventory from "@/pages/Inventory";
import Sellers from "@/pages/Sellers";
import Assignments from "@/pages/Assignments";
import PendingShipments from "@/pages/PendingShipments";
import Dispatched from "@/pages/Dispatched";
import Scan from "@/pages/Scan";
import Reorder from "@/pages/Reorder";
import Order from "@/pages/Order";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/inventory" component={Inventory} />
      <Route path="/sellers" component={Sellers} />
      <Route path="/assignments" component={Assignments} />
      <Route path="/pending" component={PendingShipments} />
      <Route path="/dispatched" component={Dispatched} />
      <Route path="/scan" component={Scan} />
      <Route path="/reorder" component={Reorder} />
      <Route path="/order" component={Order} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <OrderProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </OrderProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
