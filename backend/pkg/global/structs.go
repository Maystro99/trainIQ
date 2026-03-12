package global

import (
	"database/sql"
	"time"
)

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type RegisterRequest struct {
	Username    string
	FirstName   string
	LastName    string
	DateOfBirth string
	Gender      string
	Email       string
	Password    string
	Nickname    string
	Bio         string
	Avatar      Image
	Privacy     string
}

type VerifyRequest struct {
	Email string `json:"email"`
	Token string `json:"token"`
}

type ResendCodeRequest struct {
	Email string `json:"email"`
}

type PendingUser struct {
	Username    string
	FirstName   string
	LastName    string
	DateOfBirth string
	Gender      string
	Email       string
	Password    string
	Nickname    string
	Avatar      Image
	Bio         string
	Privacy     string
	Token       string
	Expires     time.Time
}

type Profile struct {
	ID          int
	Role        string
	Username    string
	FirstName   string
	LastName    string
	DateOfBirth string
	Gender      string
	Email       string
	CreatedAt   string
	Avatar      string
	Nickname    string
	Bio         string
	Privacy     int
}

type SessionToken struct {
	UserID int    `json:"userId"`
	Token  string `json:"token"`
	// Expires string `json:"expiresAt"` // ! deprecated
	Browser   string `json:"browser"`
	TimeStamp string `json:"timestamp"`
	Role      string ``
}

//! DEPRECATED
// type PublicPosts struct {
// 	PostID    int
// 	Username  string
// 	Header    string
// 	Body      string
// 	Image     string
// 	CreatedAt string
// 	// Comments []string
// 	// Likes    int
// 	// DisLikes int
// }

type Post struct {
	ID              int
	UserID          int
	GroupID         int
	Header          string
	Body            string
	Image           string
	Privacy         int
	CreatedAt       string
	Comment         []Comment
	Reactions       PostReactions
	SelectedUsersID []int
}
type PublicPosts struct {
	Username  string `json:"username"`
	Title     string `json:"title"`
	Content   string `json:"content"`
	Image     string `json:"image"`
	CreatedAt string `json:"createdAt"`
	// Comments []string
	// Likes    int
	// DisLikes int
}

type UserPosts struct {
	Title     string `json:"title"`
	Content   string `json:"content"`
	Image     string `json:"image"`
	Privacy   int    `json:"privacy"`
	CreatedAt string `json:"createdAt"`
}

type CreatePost struct {
	UserID          int    `json:"userId"`
	GroupID         int    `json:"groupId"`
	Header          string `json:"header"`
	Body            string `json:"body"`
	Image           Image  `json:"image"`
	Privacy         int    `json:"privacy"`
	SelectedUsersID []int  `json:"selected_users"`
}

type GetPostsRequest struct {
	PostID  int `json:"postId"`
	UserID  int `json:"userId"`
	GroupID int `json:"groupId"`
}

type UpdatePostRequest struct {
	PostID          int    `json:"postId"`
	Header          string `json:"header"`
	Body            string `json:"body"`
	Privacy         string `json:"privacy"`
	SelectedUsersID []int  `json:"selected_users"`
}

type DeletePostRequest struct {
	PostId int `json:"postId"`
}
type Comment struct {
	ID        int
	PostID    int
	UserID    int
	Body      string
	Image     string
	TimeStamp string
	Reactions CommentsReactions
}

type CreateComment struct {
	PostID int    `json:"postId"`
	Body   string `json:"body"`
	Image  Image  `json:"image"`
}

type GetCommentsRequest struct {
	PostID int `json:"postId"`
}

type DeleteCommentRequest struct {
	CommentId int `json:"commentId"`
}

type UpdateCommentRequest struct {
	CommentId int    `json:"commentId"`
	Body      string `json:"body"`
}

type PostReactions struct {
	PostID   int
	Likes    int
	DisLikes int
}
type CommentsReactions struct {
	CommentID int
	Likes     int
	DisLikes  int
}
type CreateReactionRequest struct {
	PostID    int    `json:"postId"`
	CommentID int    `json:"commentId"`
	Reaction  string `json:"reaction"`
}

type GetReactionRequest struct {
	PostID    int `json:"postId"`
	CommentID int `json:"commentId"`
}
type Group struct {
	GroupID     int    `json:"groupId"`
	OwnerID     int    `json:"ownerId"`
	Title       string `json:"title"`
	Description string `json:"description"`
	TimeStamp   string `json:"timestamp"`
}

type ChatMessage struct {
	MessageID int    `json:"messageId"`
	GroupID   int    `json:"groupId"`
	UserID    int    `json:"userId"`
	Body      string `json:"body"`
	Image     Image  `json:"image"`
	TimeStamp string `json:"timestamp"`
}

type ChatMessageRes struct {
	MessageID int    `json:"messageId"`
	GroupID   int    `json:"groupId"`
	UserID    int    `json:"userId"`
	Body      string `json:"body"`
	HasImage  bool   `json:"hasImage"`
	TimeStamp string `json:"timestamp"`
}

type Image struct {
	Data []byte
	Name string
	Type string
	Size int64
}

type Member struct {
	GroupID  int    `json:"groupId"`
	UserID   int    `json:"userId"`
	Username string `json:"username"`
	Role     string `json:"role"`
	JoinedAt string `json:"joinedAt"`
}

type Notification struct {
	ID         string `json:"notificationId"`
	SenderID   int    `json:"senderId"`
	ReceiverID int    `json:"receiverId"`
	ObjectID   int    `json:"objectId"`
	ObjectType string `json:"object"`
	Action     string `json:"action"`
	IsRead     bool   `json:"isRead"`
	TimeStamp  string `json:"createdAt"`
}

type NotificationPacket struct {
	Sent     []Notification `json:"sent"`
	Received []Notification `json:"received"`
}

type FollowsPacket struct {
	Following map[int]string `json:"following"`
	Followers map[int]string `json:"followers"`
}

// Deprecated: useless.
type Following struct {
	FollowerID int `json:"followerId"`
	FollowedID int `json:"followedId"`
}

type User struct {
	ID       int    `json:"userId"`
	Username string `json:"username"`
}

type UserInfo struct {
	ID       int
	Username string
	Role     string
}

type NotificationAction struct {
	ID     string `json:"notificationId"`
	Action string `json:"action"`
}

type Event struct {
	ID          int    `json:"eventId"`
	UserID      int    `json:"userId"`
	GroupID     int    `json:"groupId"`
	Description string `json:"description"`
	Time        string `json:"time"`
	TimeStamp   string `json:"createdAt"`
}

type EventInteraction struct {
	ID        int    `json:"interactionId"`
	UserID    int    `json:"userId"`
	EventID   int    `json:"eventId"`
	Action    string `json:"action"`
	TimeStamp string `json:"createdAt"`
}

// DIRECT MESSAGES STRUCTS

// Deprecated: bro its bad
type DMRequest struct {
	ID     int `json:"messageId"`
	UserID int `json:"userId"`
}

type DirectMessage struct {
	ID        int    `json:"messageId"`
	Sender    User   `json:"sender"`
	Receiver  User   `json:"receiver"`
	Body      string `json:"body"`
	Image     string `json:"image"`
	TimeStamp string `json:"createdAt"`
}

type DMResponse struct {
	ID        int    `json:"messageId"`
	Sender    User   `json:"sender"`
	Receiver  User   `json:"receiver"`
	Body      string `json:"body"`
	HasImage  bool   `json:"hasImage"`
	TimeStamp string `json:"createdAt"`
}

type Tx interface {
	Exec(query string, args ...any) (sql.Result, error)
	Query(query string, args ...any) (*sql.Rows, error)
	QueryRow(query string, args ...any) *sql.Row
}

// as in direct messages web socket message
type DMWSMessage struct {
	Session   string `json:"session"`
	Method    string `json:"method"`
	MessageId int
	body      string
}

// DIRECT MESSAGES END

// INTRA START

type IntraRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type IntraResponse struct {
	Data IntraData `json:"data"`
}

type IntraData struct {
	User []IntraUser `json:"user"`
}

type IntraUser struct {
	Attrs IntraAttrs `json:"attrs"`
}

type IntraAttrs struct {
	Email       string `json:"email"`
	Firstname   string `json:"firstName"`
	Lastname    string `json:"lastName"`
	DateOfBirth string `json:"dateOfBirth"`
	Gender      string `json:"genders"`
}

// INTRA END

type BlocksPacket struct {
	Blocking map[int]string `json:"blocking"`
	Blockers map[int]string `json:"blockers"`
}

type Log struct {
	ID        int    `json:"logId"`
	Level     string `json:"level"`
	UserID    int    `json:"userId"`
	Method    string `json:"method"`
	Url       string `json:"url"`
	Headers   string `json:"headers"`
	Body      string `json:"body"`
	Response  string `json:"response"`
	Note      string `json:"note"`
	TimeStamp string `json:"createdAt"`
}

type Report struct {
	ID         int    `json:"reportId"`
	Content    string `json:"content"`
	ObjectID   int    `json:"objectId"`
	ObjectType string `json:"objectType"`
	ReporterID int    `json:"reporterId"`
	TimeStamp  string `json:"createdAt"`
}
