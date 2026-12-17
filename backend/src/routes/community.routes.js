const express = require('express');
const { z } = require('zod');
const {
  CommunityCategory,
  CommunityPost,
  PostLike,
  PostComment,
  SafetyTip,
  ExternalService,
  AppFeedback,
} = require('../models');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const postSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().min(3).max(160),
  content: z.string().min(5).max(3000),
});

const commentSchema = z.object({
  comment: z.string().min(1).max(1000),
});

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional().default(''),
});

router.use(requireAuth);

router.get(
  '/safety-tips',
  asyncHandler(async (req, res) => {
    const category = req.query.category;
    const filter = category ? { category } : {};
    const tips = await SafetyTip.find(filter).sort({ createdAt: -1 });
    res.json({ tips });
  })
);

router.get(
  '/external-services',
  asyncHandler(async (req, res) => {
    const services = await ExternalService.find({ isActive: true }).sort({ name: 1 });
    res.json({ services });
  })
);

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await CommunityCategory.find().sort({ name: 1 });
    res.json({ categories });
  })
);

router.get(
  '/posts',
  asyncHandler(async (req, res) => {
    const filter = req.query.categoryId ? { categoryId: req.query.categoryId } : {};
    const posts = await CommunityPost.find(filter)
      .populate('userId', 'fullName')
      .populate('categoryId', 'name slug')
      .sort({ createdAt: -1 })
      .limit(50);

    const postIds = posts.map((p) => p._id);
    const myLikes = await PostLike.find({ userId: req.user._id, postId: { $in: postIds } });
    const likedSet = new Set(myLikes.map((l) => l.postId.toString()));

    const enriched = posts.map((p) => ({
      ...p.toObject(),
      likedByMe: likedSet.has(p._id.toString()),
    }));
    res.json({ posts: enriched });
  })
);

router.post(
  '/posts',
  validateBody(postSchema),
  asyncHandler(async (req, res) => {
    const category = await CommunityCategory.findById(req.validatedBody.categoryId);
    if (!category) {
      return res.status(404).json({ error: 'Community category not found.' });
    }
    const post = await CommunityPost.create({
      ...req.validatedBody,
      userId: req.user._id,
    });
    const populated = await CommunityPost.findById(post._id)
      .populate('userId', 'fullName')
      .populate('categoryId', 'name slug');
    res.status(201).json({ post: populated });
  })
);

router.delete(
  '/posts/:id',
  asyncHandler(async (req, res) => {
    const filter =
      req.user.role === 'admin'
        ? { _id: req.params.id }
        : { _id: req.params.id, userId: req.user._id };
    const deleted = await CommunityPost.findOneAndDelete(filter);
    if (!deleted) {
      return res.status(404).json({ error: 'Post not found or unauthorized.' });
    }
    await Promise.all([
      PostLike.deleteMany({ postId: deleted._id }),
      PostComment.deleteMany({ postId: deleted._id }),
    ]);
    res.json({ message: 'Post deleted.' });
  })
);

router.post(
  '/posts/:id/like',
  asyncHandler(async (req, res) => {
    const post = await CommunityPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    const existing = await PostLike.findOne({ postId: post._id, userId: req.user._id });
    let liked = false;
    if (existing) {
      await existing.deleteOne();
      post.likesCount = Math.max(0, post.likesCount - 1);
    } else {
      await PostLike.create({ postId: post._id, userId: req.user._id });
      post.likesCount += 1;
      liked = true;
    }
    await post.save();
    res.json({ liked, likesCount: post.likesCount });
  })
);

router.get(
  '/posts/:id/comments',
  asyncHandler(async (req, res) => {
    const comments = await PostComment.find({ postId: req.params.id })
      .populate('userId', 'fullName')
      .sort({ createdAt: 1 });
    res.json({ comments });
  })
);

router.post(
  '/posts/:id/comments',
  validateBody(commentSchema),
  asyncHandler(async (req, res) => {
    const post = await CommunityPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    const comment = await PostComment.create({
      postId: post._id,
      userId: req.user._id,
      comment: req.validatedBody.comment,
    });
    post.commentsCount += 1;
    await post.save();
    const populated = await PostComment.findById(comment._id).populate('userId', 'fullName');
    res.status(201).json({ comment: populated, commentsCount: post.commentsCount });
  })
);

router.post(
  '/feedback',
  validateBody(feedbackSchema),
  asyncHandler(async (req, res) => {
    const feedback = await AppFeedback.create({
      userId: req.user._id,
      ...req.validatedBody,
    });
    res.status(201).json({ feedback });
  })
);

module.exports = router;
