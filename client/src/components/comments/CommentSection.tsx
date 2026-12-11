'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  FaReply,
  FaThumbsUp,
  FaThumbsDown,
  FaExclamationTriangle,
  FaStar,
} from 'react-icons/fa';
import clsx from 'clsx';
import Link from 'next/link';
import { Comment } from '@/types';
import {
  getComments,
  addComment,
  likeComment,
  dislikeComment,
} from '@/lib/api';

interface CommentSectionProps {
  targetId: string;
  targetModel: 'Movie' | 'TVSeries' | 'Blog';
}

export default function CommentSection({
  targetId,
  targetModel,
}: CommentSectionProps) {
  const { data: session } = useSession();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [revealedSpoilers, setRevealedSpoilers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');

  useEffect(() => {
    fetchComments();
  }, [targetId, targetModel]);

  const fetchComments = async () => {
    try {
      const response = await getComments(targetModel, targetId);
      if (response.success) {
        setComments(response.data);
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSpoiler = (id: string) => {
    if (revealedSpoilers.includes(id)) {
      setRevealedSpoilers(revealedSpoilers.filter((i) => i !== id));
    } else {
      setRevealedSpoilers([...revealedSpoilers, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    try {
      await addComment(
        {
          targetModel,
          targetId,
          content: newComment,
          isSpoiler,
          rating: rating > 0 ? rating : undefined,
        },
        session.user.accessToken
      );

      setNewComment('');
      setIsSpoiler(false);
      setRating(0);
      alert('نظر شما ثبت شد و پس از تایید نمایش داده می‌شود.');
      fetchComments();
    } catch (error) {
      console.error('Error adding comment:', error);
      alert('خطا در ثبت نظر.');
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!session) return;

    try {
      await addComment(
        {
          targetModel,
          targetId,
          content: replyContent,
          replyTo: parentId,
        },
        session.user.accessToken
      );

      setReplyContent('');
      setReplyingTo(null);
      alert('پاسخ شما ثبت شد و پس از تایید نمایش داده می‌شود.');
      fetchComments();
    } catch (error) {
      console.error('Error adding reply:', error);
      alert('خطا در ثبت پاسخ.');
    }
  };

  const handleLike = async (commentId: string) => {
    if (!session) return alert('لطفا وارد شوید');
    try {
      await likeComment(commentId, session.user.accessToken);
      fetchComments();
    } catch (error) {
      console.error('Error liking comment:', error);
    }
  };

  const handleDislike = async (commentId: string) => {
    if (!session) return alert('لطفا وارد شوید');
    try {
      await dislikeComment(commentId, session.user.accessToken);
      fetchComments();
    } catch (error) {
      console.error('Error disliking comment:', error);
    }
  };

  const CommentItem = ({
    comment,
    isReply = false,
  }: {
    comment: Comment;
    isReply?: boolean;
  }) => (
    <div
      className={clsx(
        'flex gap-4',
        isReply ? 'mt-4 mr-8 md:mr-16 border-r-2 border-gray-800 pr-4' : 'mb-6'
      )}
    >
      <img
        src={
          comment.user.avatar ||
          `https://ui-avatars.com/api/?name=${comment.user.username}&background=random`
        }
        alt={comment.user.username}
        className='w-10 h-10 rounded-full object-cover'
      />
      <div className='flex-1'>
        <div className='bg-[#191919] p-4 rounded-lg border border-gray-800'>
          <div className='flex items-center justify-between mb-2'>
            <div className='flex items-center gap-2'>
              <h4 className='text-white font-bold text-sm'>
                {comment.user.username}
              </h4>
              {comment.rating && (
                <div className='flex text-yellow-500 text-xs'>
                  {[...Array(5)].map((_, i) => (
                    <FaStar
                      key={i}
                      className={
                        i < (comment.rating || 0)
                          ? 'text-yellow-500'
                          : 'text-gray-600'
                      }
                    />
                  ))}
                </div>
              )}
            </div>
            <span className='text-gray-500 text-xs'>
              {new Date(comment.createdAt).toLocaleDateString('fa-IR')}
            </span>
          </div>

          <div className='relative'>
            {comment.isSpoiler && !revealedSpoilers.includes(comment._id) ? (
              <div className='bg-gray-800 p-4 rounded text-center'>
                <p className='text-yellow-500 font-bold mb-2 flex items-center justify-center gap-2'>
                  <FaExclamationTriangle /> هشدار اسپویل!
                </p>
                <button
                  onClick={() => toggleSpoiler(comment._id)}
                  className='text-sm text-gray-400 hover:text-white underline'
                >
                  نمایش نظر
                </button>
              </div>
            ) : (
              <p className='text-gray-300 text-sm leading-relaxed whitespace-pre-wrap'>
                {comment.content}
              </p>
            )}
          </div>
        </div>

        <div className='flex items-center gap-4 mt-2 text-gray-500 text-xs'>
          <button
            onClick={() => handleLike(comment._id)}
            className={clsx(
              'flex items-center gap-1 transition',
              comment.likes?.includes(session?.user?.id || '')
                ? 'text-[var(--primary)]'
                : 'hover:text-[var(--primary)]'
            )}
          >
            <FaThumbsUp /> {comment.likes?.length || 0}
          </button>
          <button
            onClick={() => handleDislike(comment._id)}
            className={clsx(
              'flex items-center gap-1 transition',
              comment.dislikes?.includes(session?.user?.id || '')
                ? 'text-red-500'
                : 'hover:text-red-500'
            )}
          >
            <FaThumbsDown /> {comment.dislikes?.length || 0}
          </button>
          <button
            onClick={() => {
              if (replyingTo === comment._id) {
                setReplyingTo(null);
              } else {
                setReplyingTo(comment._id);
                setReplyContent('');
              }
            }}
            className='flex items-center gap-1 hover:text-white transition'
          >
            <FaReply /> پاسخ
          </button>
        </div>

        {replyingTo === comment._id && (
          <form
            onSubmit={(e) => handleReplySubmit(e, comment._id)}
            className='mt-4'
          >
            <textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              className='w-full bg-[#222] text-white border border-gray-700 rounded p-3 outline-none focus:border-[var(--primary)] min-h-[80px] text-sm'
              placeholder='پاسخ خود را بنویسید...'
              required
            ></textarea>
            <div className='flex justify-end gap-2 mt-2'>
              <button
                type='button'
                onClick={() => setReplyingTo(null)}
                className='text-gray-400 text-xs hover:text-white'
              >
                انصراف
              </button>
              <button
                type='submit'
                className='bg-[var(--primary)] hover:bg-red-700 text-white px-4 py-1 rounded text-xs font-bold transition'
              >
                ارسال پاسخ
              </button>
            </div>
          </form>
        )}

        {comment.replies &&
          comment.replies.map((reply) => (
            <CommentItem key={reply._id} comment={reply} isReply={true} />
          ))}
      </div>
    </div>
  );

  return (
    <div className='py-8 px-4 md:px-16 max-w-4xl'>
      <h2 className='text-2xl font-bold text-white mb-6 border-r-4 border-[var(--primary)] pr-4'>
        نظرات کاربران
      </h2>

      {session ? (
        <form
          onSubmit={handleSubmit}
          className='mb-10 bg-[#191919] p-6 rounded-lg border border-gray-800'
        >
          <div className='mb-4 flex items-center gap-2'>
            <span className='text-white text-sm'>امتیاز شما:</span>
            <div className='flex gap-1'>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type='button'
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className='focus:outline-none'
                >
                  <FaStar
                    className={clsx(
                      'text-xl transition-colors',
                      star <= (hoverRating || rating)
                        ? 'text-yellow-500'
                        : 'text-gray-600'
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className='w-full bg-[#222] text-white border border-gray-700 rounded p-4 outline-none focus:border-[var(--primary)] min-h-[100px]'
            placeholder='نظر خود را بنویسید...'
            required
          ></textarea>
          <div className='flex items-center justify-between mt-4'>
            <label className='flex items-center gap-2 text-gray-400 text-sm cursor-pointer hover:text-white'>
              <input
                type='checkbox'
                checked={isSpoiler}
                onChange={(e) => setIsSpoiler(e.target.checked)}
                className='accent-[var(--primary)]'
              />
              این نظر حاوی اسپویل است
            </label>
            <button
              type='submit'
              className='bg-[var(--primary)] hover:bg-red-700 text-white px-6 py-2 rounded font-bold transition'
            >
              ارسال نظر
            </button>
          </div>
        </form>
      ) : (
        <div className='bg-[#191919] p-6 rounded-lg border border-gray-800 mb-10 text-center'>
          <p className='text-gray-300 mb-4'>
            برای ثبت نظر و امتیازدهی لطفا وارد حساب کاربری خود شوید.
          </p>
          <Link
            href='/login'
            className='inline-block bg-[var(--primary)] hover:bg-red-700 text-white px-6 py-2 rounded font-bold transition'
          >
            ورود / ثبت نام
          </Link>
        </div>
      )}

      <div className='space-y-6'>
        {loading ? (
          <div className='text-center text-gray-500'>در حال بارگذاری...</div>
        ) : comments.length > 0 ? (
          comments.map((comment) => (
            <CommentItem key={comment._id} comment={comment} />
          ))
        ) : (
          <div className='text-center text-gray-500'>
            هنوز نظری ثبت نشده است. اولین نفر باشید!
          </div>
        )}
      </div>
    </div>
  );
}
