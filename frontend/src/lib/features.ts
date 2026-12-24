/** Which features the backend supports: all of them on this branch. On `front-end`, false means sample data. */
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
  lostPosts: true,
  /** Linking lost and found posts, and putting people in contact. */
  matching: true,
  /** Admins asking a poster for more information. */
  adminQuestions: true,
  /** New / updated / ... statuses, the numbers on Home, and marking posts resolved. */
  postStatus: true,
  editPosts: true,
  deletePosts: true,
  activity: true,
  /** Students asking for admin access. Adding an admin by email already works. */
  accessRequests: true,
}
