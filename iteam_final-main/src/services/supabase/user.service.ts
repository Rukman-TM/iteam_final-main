import { supabase } from "@/integrations/supabase/client";

export const UserService = {
  getProfile: async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle(); // Use maybeSingle() to handle missing profiles gracefully

    if (error) throw error;
    return data;
  },

  updateProfile: async (userId: string, updates: any) => {
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select()
      .maybeSingle(); // Use maybeSingle() for consistency

    if (error) throw error;
    return data;
  },

  getAllUsers: async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  },

  deleteUser: async (userId: string) => {
    try {
      // Delete from profiles table
      // Cascade deletions for related tables (student_details, staff_details, memberships)
      // should be handled by database foreign key constraints
      const { error } = await supabase
        .from("profiles")
        .delete()
        .eq("id", userId);

      if (error) throw error;
      return { success: true };
    } catch (error) {
      console.error("Error deleting user:", error);
      throw error;
    }
  },
};
