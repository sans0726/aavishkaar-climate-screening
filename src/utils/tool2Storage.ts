import { Tool2State, createBlankTool2State } from './tool2Logic';

export interface SavedTool2Assessment {
  id: string;
  tool1AssessmentId: string;
  updatedAt: string;
  company: string;
  state: Tool2State;
}

const TOOL2_STORAGE_KEY = 'aavishkaar_tool2_assessments_v1';

export function loadSavedTool2Assessments(): SavedTool2Assessment[] {
  try {
    const raw = localStorage.getItem(TOOL2_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      state: {
        ...createBlankTool2State(item.tool1AssessmentId || null),
        ...(item.state || {}),
      },
    }));
  } catch {
    return [];
  }
}

export function persistSavedTool2Assessments(list: SavedTool2Assessment[]): void {
  try {
    localStorage.setItem(TOOL2_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function findTool2ByTool1Id(
  list: SavedTool2Assessment[],
  tool1AssessmentId: string | null
): SavedTool2Assessment | null {
  if (!tool1AssessmentId) return null;
  return list.find((item) => item.tool1AssessmentId === tool1AssessmentId) || null;
}
