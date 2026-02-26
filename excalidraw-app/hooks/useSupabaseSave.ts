import { useCallback, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import { ExcalidrawElement } from "@excalidraw/element/types";
import { AppState } from "@excalidraw/excalidraw/types";
import { debounce } from "@excalidraw/common";

const SAVE_DEBOUNCE_TIMEOUT = 2000;

export const useSupabaseSave = () => {
  const userRef = useRef<any>(null);
  const boardIdRef = useRef<string | null>(null);

  // 加载用户最近的画板
  const loadLatestBoard = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("boards")
        .select("id")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .single();

      if (data) {
        boardIdRef.current = data.id;
        console.log("Loaded existing board:", data.id);
      } else {
        boardIdRef.current = null;
      }
    } catch (error) {
      console.error("Failed to load latest board:", error);
    }
  };

  useEffect(() => {
    // 监听认证状态
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      userRef.current = session?.user ?? null;
      if (session?.user) {
        loadLatestBoard(session.user.id);
      } else {
        boardIdRef.current = null;
      }
    });

    // 初始化时获取当前用户
    supabase.auth.getSession().then(({ data: { session } }) => {
      userRef.current = session?.user ?? null;
      if (session?.user) {
        loadLatestBoard(session.user.id);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const saveToSupabase = async (
    elements: readonly ExcalidrawElement[],
    appState: AppState
  ) => {
    const user = userRef.current;
    if (!user) return;

    // 过滤掉已删除的元素，减小 payload
    const activeElements = elements.filter((el) => !el.isDeleted);
    
    // 如果没有实质内容，可以考虑不保存，或者保存空状态
    if (activeElements.length === 0 && !boardIdRef.current) return;

    try {
      const payload = {
        user_id: user.id,
        elements: activeElements, // Supabase jsonb column 会自动处理 JSON 序列化
        app_state: {
          viewBackgroundColor: appState.viewBackgroundColor,
          currentItemFontFamily: appState.currentItemFontFamily,
          name: appState.name,
        },
        updated_at: new Date().toISOString(),
      };

      if (boardIdRef.current) {
        // 更新现有画板
        const { error } = await supabase
          .from("boards")
          .update(payload)
          .eq("id", boardIdRef.current);

        if (error) throw error;
        console.log("Updated board to Supabase:", boardIdRef.current);
      } else {
        // 创建新画板
        const { data, error } = await supabase
          .from("boards")
          .insert(payload)
          .select("id")
          .single();

        if (error) throw error;
        if (data) {
          boardIdRef.current = data.id;
          console.log("Created new board in Supabase:", data.id);
        }
      }
    } catch (error) {
      console.error("Error saving to Supabase:", error);
    }
  };

  // 使用 useRef 保存防抖函数，确保在多次渲染中是同一个实例
  const debouncedSaveRef = useRef(
    debounce((elements: readonly ExcalidrawElement[], appState: AppState) => {
      saveToSupabase(elements, appState);
    }, SAVE_DEBOUNCE_TIMEOUT)
  );

  return { onSupabaseChange: debouncedSaveRef.current };
};
