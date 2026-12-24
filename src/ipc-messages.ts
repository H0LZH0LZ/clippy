export const IpcMessages = {
  // Window messages
  TOGGLE_CHAT_WINDOW: "clippy_toggle_chat_window",
  MINIMIZE_CHAT_WINDOW: "clippy_minimize_chat_window",
  MAXIMIZE_CHAT_WINDOW: "clippy_maximize_chat_window",
  RESIZE_CHAT_WINDOW: "clippy_resize_chat_window",
  SET_BUBBLE_VIEW: "clippy_set_bubble_view",
  POPUP_APP_MENU: "clippy_popup_app_menu",
  START_VOICE_INPUT: "clippy_start_voice_input",
  STOP_VOICE_INPUT: "clippy_stop_voice_input",
  CLIPPY_EVENT: "clippy_event",
  TOGGLE_BUBBLE: "clippy_toggle_bubble",
  BUBBLE_TAIL: "clippy_bubble_tail",
  GET_BUBBLE_TAIL: "clippy_get_bubble_tail",
  BUBBLE_BELOW: "clippy_bubble_below",
  GET_BUBBLE_BELOW: "clippy_get_bubble_below",
  IS_STARTED_BY_USER: "clippy_is_started_by_user",
  GET_CURSOR_OFFSET: "clippy_get_cursor_offset",

  // State messages
  STATE_CHANGED: "clippy_state_changed",
  STATE_GET_FULL: "clippy_state_get_full",
  STATE_GET: "clippy_state_get",
  STATE_SET: "clippy_state_set",
  STATE_OPEN_IN_EDITOR: "clippy_state_open_in_editor",

  // Debug messages
  DEBUG_STATE_GET_FULL: "clippy_debug_state_get_full",
  DEBUG_STATE_GET: "clippy_debug_state_get",
  DEBUG_STATE_SET: "clippy_debug_state_set",
  DEBUG_STATE_CHANGED: "clippy_debug_state_changed",
  DEBUG_STATE_OPEN_IN_EDITOR: "clippy_debug_state_open_in_editor",
  DEBUG_GET_DEBUG_INFO: "clippy_debug_get_debug_info",

  // App messages
  APP_CHECK_FOR_UPDATES: "clippy_app_check_for_updates",
  UPDATE_STATUS: "clippy_update_status",
  GET_UPDATE_STATUS: "clippy_get_update_status",
  UPDATE_NOTICE: "clippy_update_notice",
  GET_UPDATE_NOTICE: "clippy_get_update_notice",
  APPLY_UPDATE: "clippy_apply_update",
  APP_GET_VERSIONS: "clippy_app__get_versions",

  // Chat messages
  CHAT_GET_CHAT_RECORDS: "clippy_chat_get_chat_records",
  CHAT_GET_CHAT_WITH_MESSAGES: "clippy_chat_get_chat_with_messages",
  CHAT_WRITE_CHAT_WITH_MESSAGES: "clippy_chat_write_chat_with_messages",
  CHAT_DELETE_CHAT: "clippy_chat_delete_chat",
  CHAT_DELETE_ALL_CHATS: "clippy_chat_delete_all_chats",
  CHAT_RENAME_CHAT: "clippy_chat_rename_chat",
  CHAT_UPDATE_NAMES: "clippy_chat_update_names",
  CHAT_RECORD_CHANGED: "clippy_chat_record_changed",
  CHAT_EXPORT_CHAT: "clippy_chat_export_chat",
  CHAT_NEW_CHAT: "clippy_chat_new_chat",

  // Cloud providers
  CLOUD_PROMPT: "clippy_cloud_prompt",
  CLOUD_ABORT: "clippy_cloud_abort",
  CLOUD_CHUNK: "clippy_cloud_chunk",
  CLOUD_SET_API_KEY: "clippy_cloud_set_api_key",
  CLOUD_CLEAR_API_KEY: "clippy_cloud_clear_api_key",
  CLOUD_LIST_MODELS: "clippy_cloud_list_models",
};
