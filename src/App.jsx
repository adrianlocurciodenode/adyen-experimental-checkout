import { useEffect, useState } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import "@adyen/adyen-web/styles/adyen.css";

import AdyenPayment from "./AdyenPayment";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AdyenPayment />,
  },
]);
export default function App() {
  return <RouterProvider router={router} />;
}
