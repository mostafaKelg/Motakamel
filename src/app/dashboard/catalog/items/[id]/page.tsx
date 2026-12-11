"use client";

import React from "react";
import { useParams } from "next/navigation";
import { ItemFormClient } from "@/components/dashboard/item-form-client";

export default function EditItemPage() {
  const params = useParams<{ id: string }>();
  return <ItemFormClient itemId={params.id} />;
}
