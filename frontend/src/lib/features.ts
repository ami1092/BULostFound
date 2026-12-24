/**
 * Which features the backend supports. Everything set to false shows sample data or disabled buttons.
 * When a feature's routes exist (see BACKEND_TODO.md), change it to true and the pages will use them.
 */
export const FEATURES: Record<
  | "lostPosts"
  | "matching"
  | "adminQuestions"
  | "postStatus"
  | "editPosts"
  | "deletePosts"
  | "activity"
  | "accessRequests",
  boolean
> = {
  /** Posting lost items, and telling lost and found posts apart. */
  lostPosts: false,
  /** Linking lost and found posts, and putting people in contact. */
  matching: false,
  /** Admins asking a poster for more information. */
  adminQuestions: false,
  /** New / updated / ... statuses, the numbers on Home, and marking posts resolved. */
  postStatus: false,
  editPosts: false,
  deletePosts: false,
  activity: false,
  /** Students asking for admin access. Adding an admin by email already works. */
  accessRequests: false,
}
