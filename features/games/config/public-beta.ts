"use client";
import { createContext } from "react";

// Only the server's access decision is exposed to the client.
export const PublicBeta = createContext(false);
