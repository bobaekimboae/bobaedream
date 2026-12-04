<?php

namespace BbCategory\Support;

use RuntimeException;

class CategoryError extends RuntimeException
{
    public function __construct(string $message, public string $codeName, public int $status = 422, public array $fields = [], public array $issues = [])
    {
        parent::__construct($message);
    }
}
