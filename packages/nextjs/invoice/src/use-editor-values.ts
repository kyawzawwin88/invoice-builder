"use client";

import { useCallback, useState } from "react";
import { valuesForCustomer, type CustomerOption, type FieldName, type FieldValues } from "./validation";

/**
 * Field values and the customer list of the draft editor. Picking or adding a customer copies
 * that customer's defaults onto the values; `onAdded` runs after a customer is added.
 */
export function useEditorValues(
  initial: FieldValues,
  initialCustomers: CustomerOption[],
  onAdded: () => void,
) {
  const [values, setValues] = useState(initial);
  const [customers, setCustomers] = useState(initialCustomers);

  const select = useCallback((customer: CustomerOption) => {
    // The seller is ours, not the customer's, so it survives the pick.
    setValues((current) => valuesForCustomer(customer, current));
  }, []);

  const added = useCallback(
    (customer: CustomerOption) => {
      setCustomers((current) =>
        current.some((c) => c.id === customer.id) ? current : [...current, customer],
      );
      select(customer);
      onAdded();
    },
    [select, onAdded],
  );

  function pick(id: string) {
    const customer = customers.find((c) => c.id === id);
    if (customer) {
      select(customer);
    } else {
      setValues((current) => ({ ...current, customerId: "" }));
    }
  }

  function change(name: Exclude<FieldName, "customerId">, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  return { values, customers, added, pick, change };
}
