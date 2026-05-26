import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OrderProvider } from "@/context/OrderContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/Layout";
import { SellerLayout } from "@/components/SellerLayout";

import SignIn from "@/pages/SignIn";

import Dashboard from "@/pages/Dashboard";
import Inventory from "@/pages/Inventory";
import Sellers from "@/pages/Sellers";
import Assignments from "@/pages/Assignments";
import PendingShipments from "@/pages/PendingShipments";
import Dispatched from "@/pages/Dispatched";
import Scan from "@/pages/Scan";
import Reorder from "@/pages/Reorder";
import Order from "@/pages/Order";
import WigRequests from "@/pages/WigRequests";
import Shipments from "@/pages/Shipments";
import NotFound from "@/pages/not-found";

import SellerInventory from "@/pages/seller/SellerInventory";
import SellerIncoming from "@/pages/seller/SellerIncoming";
import SellerRequest from "@/pages/seller/SellerRequest";
import SellerRecalls from "@/pages/seller/SellerRecalls";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
    },
  },
});

function AdminRouter() {
  return (
    <Layout>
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
        <Route path="/requests" component={WigRequests} />
        <Route path="/shipments" component={Shipments} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function SellerRouter() {
  return (
    <SellerLayout>
      <Switch>
        <Route path="/seller" component={SellerInventory} />
        <Route path="/seller/incoming" component={SellerIncoming} />
        <Route path="/seller/request" component={SellerRequest} />
        <Route path="/seller/recalls" component={SellerRecalls} />
        <Route path="/" component={SellerInventory} />
        <Route component={SellerInventory} />
      </Switch>
    </SellerLayout>
  );
}

function AppRouter() {
  const { role } = useAuth();

  if (!role) return <SignIn />;
  if (role === "seller") return <SellerRouter />;
  return <AdminRouter />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <OrderProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AppRouter />
            </WouterRouter>
            <Toaster />
          </OrderProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
