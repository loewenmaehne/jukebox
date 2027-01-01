// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import { createContext } from 'react';

// Opens Google's sign-in. What to do with its answer comes with the call:
// (onSuccess) => void
export const GoogleSignInContext = createContext(() => {});
