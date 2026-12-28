import { Router } from "express";
import { StatusCodes } from "http-status-codes";
import { omit } from "lodash-es";

import NewsArticle from "@/database/models/NewsArticle";
import asyncHandler from "@/lib/asyncHandler";

const router = Router();

const articlesPerPage = 10;

router.get("/news", asyncHandler(async (req, res) => {
    const articleId = req.query.id?.toString();

    const page = Math.max(1,
        Number(req.query.page?.toString()) || 1
    );

    if (articleId) {
        const article = await NewsArticle.findOne({ id: articleId }).lean();

        if (!article) {
            return res.sendStatus(StatusCodes.NOT_FOUND);
        }

        res.json(article);
    } else {
        const articles = await NewsArticle.find()
            .sort({ timestamp: "desc" })
            .skip((page - 1) * articlesPerPage)
            .limit(articlesPerPage)
            .lean();

        res.json(articles.map(
            article => omit(article, ["content"])
        ));
    }
}));

export default router;