import { useEffect, useState } from "react";
import { AdyenCheckout, Card, Dropin } from "@adyen/adyen-web";

import currencies from "./currencies.js";

import "./App.css";

import Modal from "react-modal";
import { useParams, useSearchParams } from "react-router-dom";
import { check } from "prettier/standalone.js";

export default function SetupIntent() {
  // const [handlerData, setHandlerData] = useState(null);

  const [authCookie, setAuthCookie] = useState(null);
  const [savePaymentMethod, setSavePaymentMethod] = useState(false);
  const [authCookieReady, setAuthCookieReady] = useState(false);
  const [priceId, setPriceId] = useState(1);

  const [currency, setCurrency] = useState("eur");

  const [modalOpen, setModalOpen] = useState(true);

  const [searchParams] = useSearchParams();

  console.log("searchParams: ", searchParams);

  useEffect(() => {
    if (!authCookieReady || searchParams.get("redirectResult")) {
      return;
    }

    const fetchPaymentMethods = async () => {
      try {
        const response = await fetch("/api/payment-method", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            // Fill cookie bellow.
            "x-auth-token": authCookie,
          },
          body: JSON.stringify({
            attachPaymentMethod: savePaymentMethod,
            currency,
            priceHandlerId: priceId,
          }),
        });

        if (response.status !== 200) {
          const data = await response.json();
          return alert(
            `Error getting client secret.\n\nStatus code: ${response.status} (${response.statusText})\nMessage: ${data.message}`,
          );
        }

        const data = await response.json();

        if (!data.handlerData) {
          alert("price changed");
          return;
        }

        const { paymentMethodsResponse, ...restHandlerData } = data.handlerData;

        const configuration = {
          clientKey: import.meta.env.VITE_ADYEN_CLIENT_key,
          ...restHandlerData,
          paymentMethodsResponse,
          environment: "TEST",
          locale: "en",
          onSubmit: async (state, component, actions) => {
            try {
              let result;

              if (savePaymentMethod) {
                result = await fetch("/api/adyen/save-payment-method", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    // Fill cookie bellow.
                    "x-auth-token": authCookie,
                  },
                  body: JSON.stringify({
                    currency: restHandlerData.amount.currency.toLowerCase(),
                    handlerData: {
                      state: state.data,
                    },
                  }),
                });
              } else {
                result = await fetch(
                  `/api/subscription?currency=${restHandlerData.amount.currency}`,
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      // Fill cookie bellow.
                      "x-auth-token": authCookie,
                    },
                    body: JSON.stringify({
                      priceId: priceId,
                      currency: restHandlerData.amount.currency,
                      handlerData: {
                        countryCode: restHandlerData.countryCode,
                        amount: restHandlerData.amount,
                        state: state.data,
                      },
                    }),
                  },
                );
              }

              // Make a POST /payments request from your server.

              const response = (await result.json()).handlerData;

              console.log("response: ", response);

              // If the /payments request from your server fails, or if an unexpected error occurs.
              if (!response.resultCode) {
                actions.reject();
                return;
              }

              const { resultCode, action, order, donationToken } = response;

              // If the /payments request request from your server is successful, you must call this to resolve whichever of the listed objects are available.
              // You must call this, even if the result of the payment is unsuccessful.
              actions.resolve({
                resultCode,
                action,
                order,
                donationToken,
              });
            } catch (error) {
              console.error("onSubmit", error);
              actions.reject();
            }
          },
          onAdditionalDetails: async (state, component, actions) => {
            console.log("ADDITIONAL DETAILS: ", state);
            try {
              // Make a POST /payments/details request from your server.
              //
              const response = await fetch(
                "/api/adyen/handle-redirect-result",
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    // Fill cookie bellow.
                    "x-auth-token": authCookie,
                  },
                  body: JSON.stringify({
                    handlerData: state,
                  }),
                },
              );

              const result = await response.json();

              // If the /payments/details request from your server fails, or if an unexpected error occurs.
              if (!result.resultCode) {
                actions.reject();
                return;
              }

              const { resultCode, action, order, donationToken } = result;

              // If the /payments/details request request form your server is successful, you must call this to resolve whichever of the listed objects are available.
              // You must call this, even if the result of the payment is unsuccessful.
              actions.resolve({
                resultCode,
                action,
                order,
                donationToken,
              });
            } catch (error) {
              console.error("onSubmit", error);
              actions.reject();
            }
          },
          onPaymentCompleted: (result, component) => {
            console.info("payment completed: ", result, component);
          },
          onPaymentFailed: (result, component) => {
            console.info("payment failed: ", result, component);
          },
          onError: (error, component) => {
            console.error(error.name, error.message, error.stack, component);
          },
        };

        console.log("data.handlerData: ", data.handlerData);

        console.log("configuration: ", configuration);

        const checkout = await AdyenCheckout(configuration);

        const dropin = new Dropin(checkout, {
          paymentMethodComponents: [Card],
          paymentMethodsConfiguration: {
            card: {
              hasHolderName: true,
              holderNameRequired: true,
              challengeWindowSize: "05",
            },
          },
        }).mount("#component-container");
      } catch (error) {
        alert(
          `Fatal error while fetching client secret\n\nError message: ${error.message}`,
        );
      }
    };

    fetchPaymentMethods();
  }, [authCookieReady]);

  // Handle 3d secure
  useEffect(() => {
    if (!authCookieReady) {
      return;
    }

    async function handleRedirectResult() {
      const handlerID = searchParams.get("handlerId");
      const redirectResult = searchParams.get("redirectResult");

      if (redirectResult) {
        console.log("HAS REDIRECT RESULT: ", redirectResult);

        const result = await fetch("/api/adyen/handle-redirect-result", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Fill cookie bellow.
            "x-auth-token": authCookie,
          },
          body: JSON.stringify({
            handlerData: {
              details: {
                redirectResult,
              },
            },
          }),
        });

        const data = await result.json();

        console.log("data: ", data);

        if (data && data.resultCode === "Authorised") {
          console.log("Payment authorized successfully!");
          // Handle successful payment authorization. For example: show a confirmation message or redirect the shopper to a confirmation page.
        } else {
          console.log("Payment failed or denied.");
          // Handle payment failure. For example: show an error message or redirect the shopper to an error page.
        }
      }
    }

    handleRedirectResult();
  }, [searchParams, authCookieReady]);

  return (
    <>
      <Modal
        ariaHideApp={false}
        isOpen={modalOpen}
        onAfterOpen={console.log}
        onRequestClose={console.log}
        style={{
          content: {
            background: "black",
          },
        }}
        contentLabel="Example Modal"
      >
        <h2>Insert auth cookie</h2>

        <div>
          <form
            action=""
            onSubmit={(ev) => {
              ev.preventDefault();
              if (!authCookie) {
                return alert("Please, insert auth cookie to continue.");
              }

              setModalOpen(false);
              setAuthCookieReady(true);
            }}
          >
            <div>
              <div>
                <input
                  onChange={(ev) => setAuthCookie(ev.target.value)}
                  style={{
                    borderRadius: "10px",
                    boxSizing: "border-box",
                    background: "#ebebeb",
                    display: "inline-block",
                    width: "100%",
                    outline: "none",
                    border: "none",
                    padding: "10px 30px",
                    color: "black",
                  }}
                />
              </div>

              <div>
                <input
                  onChange={(ev) => setPriceId(ev.target.value)}
                  placeholder="Price id"
                  style={{
                    borderRadius: "10px",
                    boxSizing: "border-box",
                    background: "#ebebeb",
                    display: "inline-block",
                    width: "100%",
                    outline: "none",
                    border: "none",
                    padding: "10px 30px",
                    color: "black",
                    marginTop: "30px",
                  }}
                />
              </div>
              <div>
                <select
                  onChange={(ev) => setCurrency(ev.target.value)}
                  placeholder="Currency id"
                  value={currency}
                  style={{
                    borderRadius: "10px",
                    boxSizing: "border-box",
                    background: "#ebebeb",
                    display: "inline-block",
                    width: "100%",
                    outline: "none",
                    border: "none",
                    padding: "10px 30px",
                    color: "black",
                    marginTop: "30px",
                  }}
                >
                  {currencies.map((currency) => (
                    <option value={currency.value}>{currency.label}</option>
                  ))}
                </select>
              </div>
              <div
                style={{
                  display: "flex",
                  marginTop: "30px",
                }}
              >
                <label htmlFor="">Save recurring payment method ?</label>
                <input
                  type="checkbox"
                  value={savePaymentMethod}
                  onChange={(ev) => setSavePaymentMethod(ev.target.checked)}
                  style={{
                    borderRadius: "10px",
                    boxSizing: "border-box",
                    background: "#ebebeb",
                    display: "inline-block",
                    outline: "none",
                    border: "none",
                    padding: "10px 30px",
                    color: "black",
                  }}
                />
              </div>
            </div>
            <div style={{ marginTop: 30 }}>
              <button type="submit"> Save</button>
            </div>
          </form>
        </div>
      </Modal>
      <div id="component-container"></div>
    </>
  );
}
